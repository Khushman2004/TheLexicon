# PublishingService

PublishingService runs on port `5005` by default. It shares the SQL Server adapter and bearer-session validation used by the other services.

```powershell
npm install
npm start
```

Apply the latest `Db\TheLexicon.sql` schema before using it. Free publishing, feeds, reports, and moderation work without Stripe configuration.

## Endpoints

Except for `/health` and the Stripe webhook, routes require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/webhooks/stripe` | Verify Stripe's signature and update subscription state |
| GET | `/api/publishing/feed` | Read published posts visible to the current user |
| GET | `/api/publishing/posts/mine` | List the current user's posts and drafts |
| POST | `/api/publishing/posts` | Create a post or draft |
| PATCH | `/api/publishing/posts/:postId` | Update one of the current user's posts or drafts |
| GET | `/api/publishing/posts/:postId` | Read an accessible post; unauthorized paid body is never returned |
| POST | `/api/publishing/reports` | Report a user, post, community, or library |
| GET | `/api/publishing/creators/me` | Read creator setup state |
| GET | `/api/publishing/creators` | Discover creators with a paid subscription plan |
| POST | `/api/publishing/creators/me/connect` | Create a Stripe Express onboarding link |
| PUT | `/api/publishing/creators/me/plan` | Set a monthly price in cents and currency |
| POST | `/api/publishing/creators/:creatorId/subscribe` | Create a Stripe-hosted subscription checkout |
| GET | `/api/publishing/subscriptions` | List the current user's creator subscriptions |
| POST | `/api/publishing/subscriptions/:creatorId/cancel` | Cancel at the end of the current billing period |
| GET | `/api/publishing/moderation/reports?status=OPEN` | List reports (admin only; use `ALL` for all states) |
| PATCH | `/api/publishing/moderation/reports/:reportId` | Set report status (admin only) |

Posts support `PUBLIC`, `FOLLOWERS`, and `SUBSCRIBERS` visibility; paid posts must be subscriber-only. Drafts are visible only to their author. Paid post bodies are withheld unless the reader has an active subscription.

## Stripe setup

Paid subscriptions use Stripe Connect Express and Stripe-hosted Checkout. Configure a Stripe platform account and Connect, then set these environment variables in the PublishingService terminal (never commit keys):

```powershell
$env:STRIPE_SECRET_KEY = "sk_test_..."
$env:FRONTEND_URL = "http://localhost:5173"
npm start
```

For local webhook development, install and authenticate the Stripe CLI, then forward supported events:

```powershell
stripe listen --forward-to localhost:5005/webhooks/stripe
```

Set the `whsec_...` secret printed by Stripe CLI before starting the service:

```powershell
$env:STRIPE_WEBHOOK_SECRET = "whsec_..."
```

Configure `checkout.session.completed` and `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted` events. Use Stripe test credentials locally. The webhook verifies the request signature against the raw body before changing subscription state. Live payment processing must be tested with the platform's Stripe account and deployment webhook URL.

## Moderation and trust

An administrator can review reports and set them to `OPEN`, `REVIEWING`, `RESOLVED`, or `DISMISSED`. Promote a trusted local administrator through SQL Server, replacing the username:

```sql
UPDATE dbo.Users SET IsAdmin = 1 WHERE Username = N'your_username';
```

Account onboarding is available in AuthService. Email verification and password recovery are intentionally not enabled yet because no email-delivery provider or sender configuration exists.
