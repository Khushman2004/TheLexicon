import Stripe from "stripe";
import { HttpError } from "../utils/httpError.js";

const POST_VISIBILITY = new Set(["PUBLIC", "FOLLOWERS", "SUBSCRIBERS"]);
const POST_STATUS = new Set(["DRAFT", "PUBLISHED"]);
const REPORT_TARGETS = new Set(["USER", "POST", "COMMUNITY", "LIBRARY"]);
const REPORT_REASONS = new Set(["HARASSMENT", "SPAM", "INAPPROPRIATE", "OTHER"]);
const REPORT_STATUSES = new Set(["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"]);

export class PublishingService {
  constructor(repository) {
    this.repository = repository;
    this.stripe = process.env.STRIPE_SECRET_KEY
      ? new Stripe(process.env.STRIPE_SECRET_KEY)
      : null;
  }

  listFeed(userId) {
    return this.repository.listFeed(userId);
  }

  listOwnPosts(userId) {
    return this.repository.listOwnPosts(userId);
  }

  async getPost(userId, postId) {
    const post = await this.repository.getPost(userId, readId(postId, "postId"));
    if (!post) throw new HttpError(404, "Post not found.");
    return post;
  }

  async createPost(userId, body) {
    return this.repository.createPost(userId, readPost(body, "DRAFT"));
  }

  async updatePost(userId, postIdValue, body) {
    const post = await this.repository.updatePost(
      userId,
      readId(postIdValue, "postId"),
      readPost(body, "DRAFT"),
    );
    if (!post) throw new HttpError(404, "Post not found.");
    return post;
  }

  async connectCreator(userId) {
    const stripe = this.requireStripe();
    const creator = await this.repository.getCreator(userId);
    let accountId = creator?.stripeAccountId;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        capabilities: { transfers: { requested: true } },
        metadata: { lexiconUserId: String(userId) },
      });
      accountId = account.id;
      await this.repository.setConnectedAccount(userId, accountId);
    }
    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: frontendUrl("/publish?connect=refresh"),
      return_url: frontendUrl("/publish?connect=complete"),
      type: "account_onboarding",
    });
    return { url: link.url };
  }

  async updatePlan(userId, body) {
    if (!isObject(body) || !Number.isSafeInteger(body.monthlyPriceCents)
      || body.monthlyPriceCents < 100 || body.monthlyPriceCents > 100000) {
      throw new HttpError(400, "monthlyPriceCents must be an integer between 100 and 100000.");
    }
    const creator = await this.repository.getCreator(userId);
    if (!creator?.stripeAccountId) {
      throw new HttpError(409, "Connect a Stripe account before setting a paid subscription price.");
    }
    await this.repository.savePlan(userId, body.monthlyPriceCents, readCurrency(body.currency));
    return this.repository.getCreator(userId);
  }

  async checkout(subscriberId, creatorIdValue) {
    const stripe = this.requireStripe();
    const creatorId = readId(creatorIdValue, "creatorId");
    if (creatorId === subscriberId) throw new HttpError(400, "You cannot subscribe to yourself.");
    const creator = await this.repository.getCreator(creatorId);
    if (!creator?.stripeAccountId || !creator.monthlyPriceCents) {
      throw new HttpError(404, "This creator has not set up paid subscriptions.");
    }
    const existing = await this.repository.getSubscription(subscriberId, creatorId);
    if (existing?.status === "ACTIVE") throw new HttpError(409, "You already subscribe to this creator.");
    const account = await stripe.accounts.retrieve(creator.stripeAccountId);
    if (!account.charges_enabled || !account.payouts_enabled) {
      throw new HttpError(409, "The creator must finish Stripe onboarding before subscriptions are available.");
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: creator.currency.toLowerCase(),
          unit_amount: creator.monthlyPriceCents,
          recurring: { interval: "month" },
          product_data: { name: `${creator.fullName || creator.username} on The Lexicon` },
        },
      }],
      subscription_data: {
        transfer_data: { destination: creator.stripeAccountId },
        metadata: { subscriberId: String(subscriberId), creatorId: String(creatorId) },
      },
      metadata: { subscriberId: String(subscriberId), creatorId: String(creatorId) },
      success_url: frontendUrl("/publish?subscription=success"),
      cancel_url: frontendUrl("/publish?subscription=cancelled"),
    });
    return { url: session.url };
  }

  async handleWebhook(rawBody, signature) {
    const stripe = this.requireStripe();
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      throw new HttpError(503, "STRIPE_WEBHOOK_SECRET is not configured.");
    }
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (error) {
      throw new HttpError(400, `Invalid Stripe webhook signature: ${error.message}`);
    }
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (session.mode === "subscription" && session.subscription) {
        const subscriptionId = typeof session.subscription === "string"
          ? session.subscription
          : session.subscription.id;
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        await this.repository.recordCheckout(
          readId(session.metadata?.subscriberId, "subscriberId"),
          readId(session.metadata?.creatorId, "creatorId"),
          typeof session.customer === "string" ? session.customer : session.customer?.id,
          subscriptionStatus(subscription.status),
          subscription.current_period_end
            ? new Date(subscription.current_period_end * 1000)
            : null,
        );
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      const subscription = event.data.object;
      await this.repository.updateSubscription(
        subscription.id,
        subscriptionStatus(subscription.status),
        subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000)
          : null,
        subscription.cancel_at_period_end === true,
      );
    }
    return { received: true };
  }

  listSubscriptions(userId) {
    return this.repository.listSubscriptions(userId);
  }

  listCreators(userId) {
    return this.repository.listCreators(userId);
  }

  async getCreator(userId) {
    const creator = await this.repository.getCreator(readId(userId, "creatorId"));
    if (!creator) throw new HttpError(404, "Creator not found.");
    return {
      ...creator,
      stripeApiConfigured: Boolean(this.stripe),
      stripePaymentsConfigured: Boolean(this.stripe && process.env.STRIPE_WEBHOOK_SECRET),
    };
  }

  async cancelSubscription(subscriberId, creatorIdValue) {
    const stripe = this.requireStripe();
    const creatorId = readId(creatorIdValue, "creatorId");
    const subscription = await this.repository.getSubscription(subscriberId, creatorId);
    if (!subscription?.stripeSubscriptionId) throw new HttpError(404, "Subscription not found.");
    if (subscription.status !== "ACTIVE") throw new HttpError(409, "Only active subscriptions can be canceled.");
    if (subscription.cancelAtPeriodEnd) throw new HttpError(409, "This subscription is already set to cancel.");
    const updated = await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });
    await this.repository.markCancelAtPeriodEnd(updated.id, true);
    return {
      status: subscriptionStatus(updated.status),
      cancelAtPeriodEnd: updated.cancel_at_period_end,
      currentPeriodEnd: updated.current_period_end
        ? new Date(updated.current_period_end * 1000)
        : null,
    };
  }

  async createReport(reporterId, body) {
    if (!isObject(body) || !REPORT_TARGETS.has(body.targetType)) {
      throw new HttpError(400, "targetType must be USER, POST, COMMUNITY, or LIBRARY.");
    }
    const targetId = readId(body.targetId, "targetId");
    if (body.targetType === "USER" && targetId === reporterId) {
      throw new HttpError(400, "You cannot report your own account.");
    }
    if (!REPORT_REASONS.has(body.reason)) {
      throw new HttpError(400, "reason must be HARASSMENT, SPAM, INAPPROPRIATE, or OTHER.");
    }
    const details = body.details ?? null;
    if (details !== null && (typeof details !== "string" || details.length > 1000)) {
      throw new HttpError(400, "details must be a string of at most 1000 characters.");
    }
    const report = await this.repository.createReport(reporterId, {
      targetType: body.targetType,
      targetId,
      reason: body.reason,
      details,
    });
    if (!report?.found) throw new HttpError(404, "Reported content was not found.");
    return report;
  }

  async listReports(moderatorId, status) {
    await this.requireModerator(moderatorId);
    const filter = status === undefined ? "OPEN" : status === "ALL" ? null : status;
    if (filter !== null && !REPORT_STATUSES.has(filter)) {
      throw new HttpError(400, "status must be OPEN, REVIEWING, RESOLVED, DISMISSED, or ALL.");
    }
    return this.repository.listReports(filter);
  }

  async updateReport(moderatorId, reportIdValue, body) {
    await this.requireModerator(moderatorId);
    const reportId = readId(reportIdValue, "reportId");
    if (!isObject(body) || !REPORT_STATUSES.has(body.status)) {
      throw new HttpError(400, "status must be OPEN, REVIEWING, RESOLVED, or DISMISSED.");
    }
    const note = body.note ?? null;
    if (note !== null && (typeof note !== "string" || note.length > 1000)) {
      throw new HttpError(400, "note must be a string of at most 1000 characters.");
    }
    const report = await this.repository.updateReport(moderatorId, reportId, body.status, note);
    if (!report) throw new HttpError(404, "Report not found.");
    return report;
  }

  async requireModerator(userId) {
    if (!(await this.repository.isAdmin(userId))) {
      throw new HttpError(403, "Moderator access is required.");
    }
  }

  requireStripe() {
    if (!this.stripe) throw new HttpError(503, "Paid publishing is unavailable until STRIPE_SECRET_KEY is configured.");
    return this.stripe;
  }
}

function frontendUrl(path) {
  const base = process.env.FRONTEND_URL ?? "http://localhost:5173";
  return new URL(path, base).toString();
}

function readId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, `${label} must be a positive integer.`);
  return id;
}

function readText(value, label, max) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new HttpError(400, `${label} must contain 1 to ${max} characters.`);
  }
  return value.trim();
}

function readPost(body, defaultStatus) {
  if (!isObject(body)) throw new HttpError(400, "Request body must be a JSON object.");
  const title = readText(body.title, "title", 200);
  const content = readText(body.body, "body", 50000);
  const visibility = body.visibility ?? "PUBLIC";
  const status = body.status ?? defaultStatus;
  const isPaid = body.isPaid ?? false;
  if (!POST_VISIBILITY.has(visibility)) throw new HttpError(400, "Invalid post visibility.");
  if (!POST_STATUS.has(status)) throw new HttpError(400, "status must be DRAFT or PUBLISHED.");
  if (typeof isPaid !== "boolean") throw new HttpError(400, "isPaid must be a boolean.");
  if (isPaid && visibility !== "SUBSCRIBERS") {
    throw new HttpError(400, "Paid posts must be visible to subscribers.");
  }
  return { title, body: content, visibility, isPaid, status };
}

function readCurrency(value) {
  const currency = value ?? "usd";
  if (typeof currency !== "string" || !/^[a-z]{3}$/i.test(currency)) {
    throw new HttpError(400, "currency must be a three-letter ISO code.");
  }
  return currency.toLowerCase();
}

function subscriptionStatus(status) {
  if (status === "active" || status === "trialing") return "ACTIVE";
  if (status === "past_due") return "PAST_DUE";
  if (status === "canceled") return "CANCELED";
  return "INCOMPLETE";
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
