import { useCallback, useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { publishingApi } from "../api.js";
import { MistakeAwareInput, MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";

export default function PublishingPage({ token }) {
  const [feed, setFeed] = useState([]);
  const [posts, setPosts] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [creators, setCreators] = useState([]);
  const [reports, setReports] = useState([]);
  const [creator, setCreator] = useState(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingPostId, setEditingPostId] = useState(null);
  const [visibility, setVisibility] = useState("PUBLIC");
  const [isPaid, setIsPaid] = useState(false);
  const [status, setStatus] = useState("PUBLISHED");
  const [price, setPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reportingPostId, setReportingPostId] = useState(null);
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDetails, setReportDetails] = useState("");
  const [moderationStatus, setModerationStatus] = useState("OPEN");
  const stripeApiConfigured = creator?.stripeApiConfigured === true;
  const stripePaymentsConfigured = creator?.stripePaymentsConfigured === true;
  const stripeLockMessage = !stripeApiConfigured
    ? "Paid subscriptions are locked until Stripe is configured."
    : "Paid subscriptions are locked until the Stripe webhook is configured.";

  const refresh = useCallback(async () => {
    const [feedResult, postsResult, creatorResult, subscriptionsResult, creatorsResult] = await Promise.all([
      publishingApi.feed(token),
      publishingApi.ownPosts(token),
      publishingApi.getCreator(token),
      publishingApi.subscriptions(token),
      publishingApi.creators(token),
    ]);
    const reportResult = creatorResult.creator.isAdmin
      ? await publishingApi.reports(token, moderationStatus)
      : { reports: [] };
    setFeed(feedResult.posts);
    setPosts(postsResult.posts);
    setCreator(creatorResult.creator);
    setSubscriptions(subscriptionsResult.subscriptions);
    setCreators(creatorsResult.creators);
    setReports(reportResult.reports);
    setPrice(creatorResult.creator.monthlyPriceCents
      ? String(creatorResult.creator.monthlyPriceCents / 100)
      : "");
  }, [token, moderationStatus]);

  useEffect(() => {
    let active = true;
    refresh()
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [refresh]);

  async function runAction(action, successMessage) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      if (result?.url) {
        window.location.assign(result.url);
        return;
      }
      await refresh();
      setMessage(successMessage);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function createPost(event) {
    event.preventDefault();
    runAction(async () => {
      const postBody = {
        title,
        body,
        visibility,
        isPaid,
        status,
      };
      const result = editingPostId
        ? await publishingApi.updatePost(token, editingPostId, postBody)
        : await publishingApi.createPost(token, postBody);
      setTitle("");
      setBody("");
      setEditingPostId(null);
      return result;
    }, status === "DRAFT" ? "Draft saved." : "Your post is published.");
  }

  function savePlan(event) {
    event.preventDefault();
    const monthlyPriceCents = Math.round(Number(price) * 100);
    runAction(() => publishingApi.updatePlan(token, monthlyPriceCents, "usd"), "Creator plan saved.");
  }

  function submitReport(event, postId) {
    event.preventDefault();
    runAction(async () => {
      const result = await publishingApi.report(token, {
        targetType: "POST",
        targetId: postId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportingPostId(null);
      setReportDetails("");
      return result;
    }, "Thank you. Your report was sent to moderation.");
  }

  return (
    <section className="feature-page">
      <header className="feature-heading">
        <p className="eyebrow">YOUR WORDS, OUT IN THE WORLD</p>
        <h1>Publishing</h1>
        <p>Write for your readers, keep drafts, and discover new notes from the community.</p>
      </header>
      {error && <div className="feature-alert" role="alert">{error}</div>}
      {message && <div className="feature-success" role="status">{message}</div>}
      {loading ? <p className="feature-muted">Opening your publication…</p> : (
        <div className="publishing-layout">
          <div className="publishing-main">
            <section className="feature-card">
              <h2>Write a post</h2>
              {editingPostId && <p className="feature-muted">Editing a saved post. <button className="report-link" type="button" onClick={() => {
                setEditingPostId(null);
                setTitle("");
                setBody("");
                setVisibility("PUBLIC");
                setIsPaid(false);
                setStatus("PUBLISHED");
              }}>Cancel edit</button></p>}
              <form className="publishing-form" onSubmit={createPost}>
                <label htmlFor="post-title">Title</label>
                <MistakeAwareInput id="post-title" maxLength="200" required value={title} onChange={(event) => setTitle(event.target.value)} />
                <label htmlFor="post-body">Your post</label>
                <MistakeAwareTextarea id="post-body" maxLength="50000" required rows="8" value={body} onChange={(event) => setBody(event.target.value)} />
                <div className="feature-form-row">
                  <label htmlFor="post-visibility">Who can read it?</label>
                  <select id="post-visibility" value={visibility} onChange={(event) => {
                    setVisibility(event.target.value);
                    if (event.target.value !== "SUBSCRIBERS") setIsPaid(false);
                  }}>
                    <option value="PUBLIC">Everyone</option>
                    <option value="FOLLOWERS">Followers</option>
                    <option value="SUBSCRIBERS">Subscribers</option>
                  </select>
                </div>
                {visibility === "SUBSCRIBERS" && (
                  <label className="feature-check">
                    <input type="checkbox" checked={isPaid} disabled={!stripePaymentsConfigured} onChange={(event) => setIsPaid(event.target.checked)} />
                    Paid subscriber-only post {!stripePaymentsConfigured && <LockKeyhole size={13} aria-label="Locked" />}
                  </label>
                )}
                {visibility === "SUBSCRIBERS" && !stripePaymentsConfigured && (
                  <p className="stripe-lock-notice" role="status"><LockKeyhole size={14} /> {stripeLockMessage}</p>
                )}
                <div className="feature-form-row">
                  <label htmlFor="post-status">Save as</label>
                  <select id="post-status" value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="PUBLISHED">Publish now</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                  <button className="feature-button" disabled={busy || (isPaid && !stripePaymentsConfigured)}>Save post</button>
                </div>
              </form>
            </section>

            <section className="feature-card">
              <div className="feature-section-heading"><h2>Reader feed</h2><span>{feed.length} posts</span></div>
              {feed.length ? <div className="publication-list">
                {feed.map((post) => (
                  <article className="publication-post" key={post.id}>
                    <div className="publication-meta">
                      <strong>{post.authorName || post.authorUsername}</strong>
                      <span>{post.visibility.toLowerCase()}{post.isPaid ? " · paid" : ""}</span>
                    </div>
                    <h3>{post.title}</h3>
                    {post.paywalled ? (
                      <div className="paywall-note">
                        <p>Subscribe to {post.authorName || post.authorUsername} to read this post.</p>
                        <button className="feature-button" disabled={busy || !stripePaymentsConfigured} onClick={() => runAction(
                          () => publishingApi.subscribe(token, post.authorId),
                          "Subscription active.",
                        )}>{stripePaymentsConfigured ? "Subscribe" : <><LockKeyhole size={14} /> Locked</>}</button>
                      </div>
                    ) : <p className="publication-body">{post.body}</p>}
                    {!post.paywalled && (
                      <div className="post-report-area">
                        {reportingPostId === post.id ? (
                          <form className="report-form" onSubmit={(event) => submitReport(event, post.id)}>
                            <label>Reason
                              <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
                                <option value="SPAM">Spam</option>
                                <option value="HARASSMENT">Harassment</option>
                                <option value="INAPPROPRIATE">Inappropriate content</option>
                                <option value="OTHER">Other</option>
                              </select>
                            </label>
                            <MistakeAwareTextarea maxLength="1000" rows="2" placeholder="Additional context (optional)" value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} />
                            <button className="feature-button secondary" disabled={busy}>Send report</button>
                          </form>
                        ) : <button className="report-link" onClick={() => setReportingPostId(post.id)}>Report post</button>}
                      </div>
                    )}
                  </article>
                ))}
              </div> : <p className="feature-muted">No posts in your feed yet. Publish a note or follow readers to find more.</p>}
            </section>
          </div>

          <aside className="publishing-side">
            <section className="feature-card">
              <h2>Creator subscriptions</h2>
              <p className="feature-muted">Connect Stripe to accept paid monthly subscriptions. Stripe handles checkout and payouts.</p>
              {!stripePaymentsConfigured && <p className="stripe-lock-notice" role="status"><LockKeyhole size={14} /> {stripeLockMessage}</p>}
              <button className="feature-button secondary" disabled={busy || !stripeApiConfigured} onClick={() => runAction(
                () => publishingApi.connectCreator(token),
                "Continue Stripe onboarding in the opened page.",
              )}>{stripeApiConfigured ? (creator?.stripeAccountId ? "Continue Stripe setup" : "Connect Stripe") : <><LockKeyhole size={14} /> Stripe unavailable</>}</button>
              {creator?.stripeAccountId && (
                <form className="plan-form" onSubmit={savePlan}>
                  <label htmlFor="creator-price">Monthly price (USD)</label>
                  <input id="creator-price" type="number" min="1" max="1000" step="0.01" required disabled={!stripePaymentsConfigured} value={price} onChange={(event) => setPrice(event.target.value)} />
                  <button className="feature-button" disabled={busy || !stripePaymentsConfigured}>{!stripePaymentsConfigured && <LockKeyhole size={14} />} Save subscription price</button>
                </form>
              )}
            </section>
            <section className="feature-card">
              <h2>Discover creators</h2>
              {creators.length ? creators.map((item) => (
                <article className="creator-entry" key={item.id}>
                  <div>
                    <strong>{item.fullName || item.username}</strong>
                    <span>{new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: item.currency || "USD",
                    }).format(item.monthlyPriceCents / 100)} / month</span>
                  </div>
                  {item.subscriptionStatus === "ACTIVE"
                    ? <span className="subscribed-label">Subscribed</span>
                    : <button className="feature-button secondary" disabled={busy || !stripePaymentsConfigured} onClick={() => runAction(
                      () => publishingApi.subscribe(token, item.id),
                      "Continue to secure checkout.",
                    )}>{stripePaymentsConfigured ? "Subscribe" : <><LockKeyhole size={14} /> Locked</>}</button>}
                </article>
              )) : <p className="feature-muted">No creators have set up paid subscriptions yet.</p>}
            </section>
            <section className="feature-card">
              <h2>Your drafts</h2>
              {posts.filter((post) => post.status === "DRAFT").length
                ? posts.filter((post) => post.status === "DRAFT").map((post) => (
                  <article className="draft-entry" key={post.id}>
                    <span>{post.title}</span>
                    <button className="report-link" type="button" onClick={() => {
                      setEditingPostId(post.id);
                      setTitle(post.title);
                      setBody(post.body);
                      setVisibility(post.visibility);
                      setIsPaid(post.isPaid);
                      setStatus(post.status);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}>Edit</button>
                  </article>
                ))
                : <p className="feature-muted">No drafts saved.</p>}
              <h2 className="subscription-heading">Subscriptions</h2>
              {subscriptions.length
                ? subscriptions.map((item) => (
                  <article className="draft-entry" key={item.id}>
                    <span>{item.creatorName || item.creatorUsername} · {item.cancelAtPeriodEnd ? "cancels at period end" : item.status.toLowerCase()}</span>
                    {item.status === "ACTIVE" && !item.cancelAtPeriodEnd && (
                      <button className="report-link" type="button" disabled={busy || !stripeApiConfigured} onClick={() => runAction(
                        () => publishingApi.cancelSubscription(token, item.creatorId),
                        "Subscription will end after the current billing period.",
                      )}>{!stripeApiConfigured && <LockKeyhole size={12} />} Cancel</button>
                    )}
                  </article>
                ))
                : <p className="feature-muted">You’re not subscribed to any creators yet.</p>}
            </section>
            {creator?.isAdmin && (
              <section className="feature-card">
                <div className="feature-section-heading"><h2>Moderation queue</h2></div>
                <select className="moderation-filter" value={moderationStatus} onChange={(event) => setModerationStatus(event.target.value)}>
                  <option value="OPEN">Open reports</option>
                  <option value="REVIEWING">In review</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="DISMISSED">Dismissed</option>
                  <option value="ALL">All reports</option>
                </select>
                {reports.length ? reports.map((report) => (
                  <article className="moderation-report" key={report.id}>
                    <strong>{report.targetType}: {report.targetLabel || report.targetId}</strong>
                    <span>{report.reason} · reported by {report.reporterUsername}</span>
                    {report.details && <p>{report.details}</p>}
                    <div className="moderation-actions">
                      {report.status !== "REVIEWING" && <button className="feature-button secondary" disabled={busy} onClick={() => runAction(() => publishingApi.updateReport(token, report.id, "REVIEWING"), "Report updated.")}>Review</button>}
                      {report.status !== "RESOLVED" && <button className="feature-button" disabled={busy} onClick={() => runAction(() => publishingApi.updateReport(token, report.id, "RESOLVED"), "Report resolved.")}>Resolve</button>}
                      {report.status !== "DISMISSED" && <button className="feature-button secondary" disabled={busy} onClick={() => runAction(() => publishingApi.updateReport(token, report.id, "DISMISSED"), "Report dismissed.")}>Dismiss</button>}
                    </div>
                  </article>
                )) : <p className="feature-muted">No reports in this queue.</p>}
              </section>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
