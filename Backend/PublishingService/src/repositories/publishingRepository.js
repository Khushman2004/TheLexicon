import { pool, sql } from "../database.js";

const POST_COLUMNS = `
  p.Id AS id, p.AuthorUserId AS authorId, u.Username AS authorUsername,
  u.FullName AS authorName, p.Title AS title,
  p.Visibility AS visibility, p.IsPaid AS isPaid, p.Status AS status,
  p.PublishedAt AS publishedAt, p.CreatedAt AS createdAt, p.UpdatedAt AS updatedAt`;

export class PublishingRepository {
  async createPost(authorId, post) {
    const result = await pool.request()
      .input("authorId", sql.Int, authorId)
      .input("title", sql.NVarChar(200), post.title)
      .input("body", sql.NVarChar(sql.MAX), post.body)
      .input("visibility", sql.NVarChar(16), post.visibility)
      .input("isPaid", sql.Bit, post.isPaid)
      .input("status", sql.NVarChar(16), post.status)
      .query(`
        INSERT INTO dbo.PublicationPosts
          (AuthorUserId, Title, Body, Visibility, IsPaid, Status, PublishedAt)
        OUTPUT INSERTED.Id AS id, INSERTED.AuthorUserId AS authorId,
          INSERTED.Title AS title, INSERTED.Body AS body,
          INSERTED.Visibility AS visibility, INSERTED.IsPaid AS isPaid,
          INSERTED.Status AS status, INSERTED.PublishedAt AS publishedAt,
          INSERTED.CreatedAt AS createdAt
        VALUES (@authorId, @title, @body, @visibility, @isPaid, @status,
          CASE WHEN @status = N'PUBLISHED' THEN SYSDATETIMEOFFSET() ELSE NULL END);`);
    return result.recordset[0];
  }

  async listOwnPosts(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT ${POST_COLUMNS}, p.Body AS body FROM dbo.PublicationPosts AS p
      INNER JOIN dbo.Users AS u ON u.Id = p.AuthorUserId
      WHERE p.AuthorUserId = @userId ORDER BY p.UpdatedAt DESC;`);
    return result.recordset;
  }

  async updatePost(authorId, postId, post) {
    const result = await pool.request()
      .input("authorId", sql.Int, authorId)
      .input("postId", sql.Int, postId)
      .input("title", sql.NVarChar(200), post.title)
      .input("body", sql.NVarChar(sql.MAX), post.body)
      .input("visibility", sql.NVarChar(16), post.visibility)
      .input("isPaid", sql.Bit, post.isPaid)
      .input("status", sql.NVarChar(16), post.status)
      .query(`
        UPDATE dbo.PublicationPosts
        SET Title = @title, Body = @body, Visibility = @visibility, IsPaid = @isPaid,
          Status = @status,
          PublishedAt = CASE
            WHEN @status = N'PUBLISHED' THEN COALESCE(PublishedAt, SYSDATETIMEOFFSET())
            ELSE NULL END,
          UpdatedAt = SYSDATETIMEOFFSET()
        OUTPUT INSERTED.Id AS id, INSERTED.AuthorUserId AS authorId,
          INSERTED.Title AS title, INSERTED.Body AS body,
          INSERTED.Visibility AS visibility, INSERTED.IsPaid AS isPaid,
          INSERTED.Status AS status, INSERTED.PublishedAt AS publishedAt,
          INSERTED.UpdatedAt AS updatedAt
        WHERE Id = @postId AND AuthorUserId = @authorId;`);
    return result.recordset[0] ?? null;
  }

  async listFeed(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT TOP (100) ${POST_COLUMNS},
        CAST(CASE WHEN EXISTS (
          SELECT 1 FROM dbo.CreatorSubscriptions AS s
          WHERE s.SubscriberUserId = @userId AND s.CreatorUserId = p.AuthorUserId
            AND s.Status = N'ACTIVE'
            AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
        ) THEN 1 ELSE 0 END AS bit) AS isSubscribed,
        CAST(CASE WHEN p.IsPaid = 1 AND p.AuthorUserId <> @userId
          AND NOT EXISTS (
            SELECT 1 FROM dbo.CreatorSubscriptions AS s
            WHERE s.SubscriberUserId = @userId AND s.CreatorUserId = p.AuthorUserId
              AND s.Status = N'ACTIVE'
              AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
          ) THEN 1 ELSE 0 END AS bit) AS paywalled,
        CASE WHEN p.IsPaid = 1 AND p.AuthorUserId <> @userId
          AND NOT EXISTS (
            SELECT 1 FROM dbo.CreatorSubscriptions AS s
            WHERE s.SubscriberUserId = @userId AND s.CreatorUserId = p.AuthorUserId
              AND s.Status = N'ACTIVE'
              AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
          ) THEN NULL ELSE p.Body END AS body
      FROM dbo.PublicationPosts AS p
      INNER JOIN dbo.Users AS u ON u.Id = p.AuthorUserId
      WHERE p.Status = N'PUBLISHED'
        AND (p.AuthorUserId = @userId
          OR p.Visibility = N'PUBLIC'
          OR (p.Visibility = N'FOLLOWERS' AND EXISTS (
            SELECT 1 FROM dbo.UserFollows AS f
            WHERE f.FollowerUserId = @userId AND f.FollowedUserId = p.AuthorUserId
          ))
          OR (p.Visibility = N'SUBSCRIBERS' AND (
            p.AuthorUserId = @userId OR EXISTS (
              SELECT 1 FROM dbo.CreatorSubscriptions AS s
              WHERE s.SubscriberUserId = @userId AND s.CreatorUserId = p.AuthorUserId
                AND s.Status = N'ACTIVE'
                AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
            )
          )))
      ORDER BY p.PublishedAt DESC, p.Id DESC;`);
    return result.recordset;
  }

  async getPost(userId, postId) {
    const result = await pool.request()
      .input("userId", sql.Int, userId)
      .input("postId", sql.Int, postId)
      .query(`
        SELECT ${POST_COLUMNS}, p.Body AS body,
          CAST(CASE WHEN EXISTS (
            SELECT 1 FROM dbo.CreatorSubscriptions AS s
            WHERE s.SubscriberUserId = @userId AND s.CreatorUserId = p.AuthorUserId
              AND s.Status = N'ACTIVE'
              AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
          ) THEN 1 ELSE 0 END AS bit) AS isSubscribed
        FROM dbo.PublicationPosts AS p
        INNER JOIN dbo.Users AS u ON u.Id = p.AuthorUserId
        WHERE p.Id = @postId AND (
          p.AuthorUserId = @userId
          OR (p.Status = N'PUBLISHED' AND p.Visibility = N'PUBLIC')
          OR (p.Status = N'PUBLISHED' AND p.Visibility = N'FOLLOWERS' AND EXISTS (
            SELECT 1 FROM dbo.UserFollows
            WHERE FollowerUserId = @userId AND FollowedUserId = p.AuthorUserId
          ))
          OR (p.Status = N'PUBLISHED' AND p.Visibility = N'SUBSCRIBERS' AND EXISTS (
            SELECT 1 FROM dbo.CreatorSubscriptions
            WHERE SubscriberUserId = @userId AND CreatorUserId = p.AuthorUserId
              AND Status = N'ACTIVE'
              AND (CurrentPeriodEnd IS NULL OR CurrentPeriodEnd > SYSDATETIMEOFFSET())
          ))
        );`);
    const post = result.recordset[0] ?? null;
    if (post?.isPaid && post.authorId !== userId && !post.isSubscribed) {
      return { ...post, body: null, paywalled: true };
    }
    return post;
  }

  async getCreator(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT u.Id AS id, u.Username AS username, u.FullName AS fullName,
        u.StripeAccountId AS stripeAccountId, u.IsAdmin AS isAdmin,
        p.MonthlyPriceCents AS monthlyPriceCents, p.Currency AS currency
      FROM dbo.Users AS u
      LEFT JOIN dbo.CreatorPlans AS p ON p.CreatorUserId = u.Id
      WHERE u.Id = @userId;`);
    return result.recordset[0] ?? null;
  }

  async listCreators(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT TOP (100) u.Id AS id, u.Username AS username, u.FullName AS fullName,
        p.MonthlyPriceCents AS monthlyPriceCents, p.Currency AS currency,
        s.Status AS subscriptionStatus
      FROM dbo.CreatorPlans AS p
      INNER JOIN dbo.Users AS u ON u.Id = p.CreatorUserId
      LEFT JOIN dbo.CreatorSubscriptions AS s
        ON s.CreatorUserId = u.Id AND s.SubscriberUserId = @userId
          AND s.Status = N'ACTIVE'
          AND (s.CurrentPeriodEnd IS NULL OR s.CurrentPeriodEnd > SYSDATETIMEOFFSET())
      WHERE u.Id <> @userId AND u.StripeAccountId IS NOT NULL
      ORDER BY CASE WHEN s.Status = N'ACTIVE' THEN 0 ELSE 1 END,
        p.MonthlyPriceCents, u.Username;`);
    return result.recordset;
  }

  async createReport(reporterId, report) {
    const result = await pool.request()
      .input("reporterId", sql.Int, reporterId)
      .input("targetType", sql.NVarChar(20), report.targetType)
      .input("targetId", sql.Int, report.targetId)
      .input("reason", sql.NVarChar(40), report.reason)
      .input("details", sql.NVarChar(1000), report.details)
      .query(`
        IF NOT (
          (@targetType = N'USER' AND EXISTS (SELECT 1 FROM dbo.Users WHERE Id = @targetId))
          OR (@targetType = N'POST' AND EXISTS (SELECT 1 FROM dbo.PublicationPosts WHERE Id = @targetId))
          OR (@targetType = N'COMMUNITY' AND EXISTS (SELECT 1 FROM dbo.Communities WHERE Id = @targetId))
          OR (@targetType = N'LIBRARY' AND EXISTS (SELECT 1 FROM dbo.Libraries WHERE Id = @targetId))
        )
        BEGIN SELECT CAST(0 AS bit) AS found; RETURN; END;
        IF EXISTS (
          SELECT 1 FROM dbo.ContentReports
          WHERE ReporterUserId = @reporterId AND TargetType = @targetType
            AND TargetId = @targetId AND Status IN (N'OPEN', N'REVIEWING')
        )
        BEGIN SELECT CAST(1 AS bit) AS found, CAST(1 AS bit) AS duplicate; RETURN; END;
        INSERT INTO dbo.ContentReports (ReporterUserId, TargetType, TargetId, Reason, Details)
        OUTPUT CAST(1 AS bit) AS found, INSERTED.Id AS id,
          INSERTED.TargetType AS targetType, INSERTED.TargetId AS targetId,
          INSERTED.Reason AS reason, INSERTED.Details AS details,
          INSERTED.Status AS status, INSERTED.CreatedAt AS createdAt
        VALUES (@reporterId, @targetType, @targetId, @reason, @details);`);
    return result.recordset[0] ?? null;
  }

  async isAdmin(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT IsAdmin AS isAdmin FROM dbo.Users WHERE Id = @userId;`);
    return result.recordset[0]?.isAdmin === true;
  }

  async listReports(status) {
    const result = await pool.request()
      .input("status", sql.NVarChar(16), status)
      .query(`
        SELECT TOP (200) r.Id AS id, r.ReporterUserId AS reporterUserId,
          reporter.Username AS reporterUsername, r.TargetType AS targetType,
          r.TargetId AS targetId,
          COALESCE(targetUser.Username, p.Title, community.Name, library.Name) AS targetLabel,
          r.Reason AS reason, r.Details AS details, r.Status AS status,
          r.ModeratorNote AS moderatorNote, r.CreatedAt AS createdAt,
          r.ResolvedAt AS resolvedAt
        FROM dbo.ContentReports AS r
        INNER JOIN dbo.Users AS reporter ON reporter.Id = r.ReporterUserId
        LEFT JOIN dbo.Users AS targetUser ON r.TargetType = N'USER' AND targetUser.Id = r.TargetId
        LEFT JOIN dbo.PublicationPosts AS p ON r.TargetType = N'POST' AND p.Id = r.TargetId
        LEFT JOIN dbo.Communities AS community ON r.TargetType = N'COMMUNITY' AND community.Id = r.TargetId
        LEFT JOIN dbo.Libraries AS library ON r.TargetType = N'LIBRARY' AND library.Id = r.TargetId
        WHERE @status IS NULL OR r.Status = @status
        ORDER BY CASE r.Status WHEN N'OPEN' THEN 0 WHEN N'REVIEWING' THEN 1 ELSE 2 END,
          r.CreatedAt;`);
    return result.recordset;
  }

  async updateReport(moderatorId, reportId, status, note) {
    const result = await pool.request()
      .input("moderatorId", sql.Int, moderatorId)
      .input("reportId", sql.Int, reportId)
      .input("status", sql.NVarChar(16), status)
      .input("note", sql.NVarChar(1000), note)
      .query(`
        UPDATE dbo.ContentReports
        SET Status = @status, ModeratorUserId = @moderatorId, ModeratorNote = @note,
          ResolvedAt = CASE WHEN @status IN (N'RESOLVED', N'DISMISSED')
            THEN SYSDATETIMEOFFSET() ELSE NULL END
        OUTPUT INSERTED.Id AS id, INSERTED.TargetType AS targetType,
          INSERTED.TargetId AS targetId, INSERTED.Status AS status,
          INSERTED.ModeratorNote AS moderatorNote, INSERTED.ResolvedAt AS resolvedAt
        WHERE Id = @reportId;`);
    return result.recordset[0] ?? null;
  }

  async setConnectedAccount(userId, accountId) {
    await pool.request()
      .input("userId", sql.Int, userId)
      .input("accountId", sql.NVarChar(128), accountId)
      .query("UPDATE dbo.Users SET StripeAccountId = @accountId WHERE Id = @userId;");
  }

  async savePlan(userId, amount, currency) {
    await pool.request()
      .input("userId", sql.Int, userId)
      .input("amount", sql.Int, amount)
      .input("currency", sql.Char(3), currency)
      .query(`
        UPDATE dbo.CreatorPlans
        SET MonthlyPriceCents = @amount, Currency = @currency, UpdatedAt = SYSDATETIMEOFFSET()
        WHERE CreatorUserId = @userId;
        IF @@ROWCOUNT = 0
          INSERT INTO dbo.CreatorPlans (CreatorUserId, MonthlyPriceCents, Currency)
          VALUES (@userId, @amount, @currency);`);
  }

  async getSubscription(subscriberId, creatorId) {
    const result = await pool.request()
      .input("subscriberId", sql.Int, subscriberId)
      .input("creatorId", sql.Int, creatorId)
      .query(`
        SELECT Id AS id,
          CASE WHEN Status = N'ACTIVE' AND CurrentPeriodEnd <= SYSDATETIMEOFFSET()
            THEN N'CANCELED' ELSE Status END AS status,
          CurrentPeriodEnd AS currentPeriodEnd,
          StripeSubscriptionId AS stripeSubscriptionId, CancelAtPeriodEnd AS cancelAtPeriodEnd
        FROM dbo.CreatorSubscriptions
        WHERE SubscriberUserId = @subscriberId AND CreatorUserId = @creatorId;`);
    return result.recordset[0] ?? null;
  }

  async listSubscriptions(userId) {
    const result = await pool.request().input("userId", sql.Int, userId).query(`
      SELECT s.Id AS id,
        CASE WHEN s.Status = N'ACTIVE' AND s.CurrentPeriodEnd <= SYSDATETIMEOFFSET()
          THEN N'CANCELED' ELSE s.Status END AS status,
        s.CurrentPeriodEnd AS currentPeriodEnd,
        s.CancelAtPeriodEnd AS cancelAtPeriodEnd,
        u.Id AS creatorId, u.Username AS creatorUsername, u.FullName AS creatorName
      FROM dbo.CreatorSubscriptions AS s
      INNER JOIN dbo.Users AS u ON u.Id = s.CreatorUserId
      WHERE s.SubscriberUserId = @userId
      ORDER BY s.CreatedAt DESC;`);
    return result.recordset;
  }

  async recordCheckout(subscriberId, creatorId, subscriptionId, customerId, status, periodEnd) {
    await pool.request()
      .input("subscriberId", sql.Int, subscriberId)
      .input("creatorId", sql.Int, creatorId)
      .input("subscriptionId", sql.NVarChar(128), subscriptionId)
      .input("customerId", sql.NVarChar(128), customerId)
      .input("status", sql.NVarChar(20), status)
      .input("periodEnd", sql.DateTimeOffset, periodEnd)
      .query(`
        UPDATE dbo.CreatorSubscriptions
        SET StripeSubscriptionId = @subscriptionId, StripeCustomerId = @customerId,
          Status = @status, CurrentPeriodEnd = @periodEnd, CancelAtPeriodEnd = 0,
          UpdatedAt = SYSDATETIMEOFFSET()
        WHERE SubscriberUserId = @subscriberId AND CreatorUserId = @creatorId;
        IF @@ROWCOUNT = 0
          INSERT INTO dbo.CreatorSubscriptions
            (SubscriberUserId, CreatorUserId, StripeSubscriptionId, StripeCustomerId, Status,
             CurrentPeriodEnd, CancelAtPeriodEnd)
          VALUES (@subscriberId, @creatorId, @subscriptionId, @customerId, @status, @periodEnd, 0);`);
  }

  async updateSubscription(subscriptionId, status, periodEnd, cancelAtPeriodEnd) {
    await pool.request()
      .input("subscriptionId", sql.NVarChar(128), subscriptionId)
      .input("status", sql.NVarChar(20), status)
      .input("periodEnd", sql.DateTimeOffset, periodEnd)
      .input("cancelAtPeriodEnd", sql.Bit, cancelAtPeriodEnd)
      .query(`
        UPDATE dbo.CreatorSubscriptions
        SET Status = @status, CurrentPeriodEnd = @periodEnd,
          CancelAtPeriodEnd = @cancelAtPeriodEnd, UpdatedAt = SYSDATETIMEOFFSET()
        WHERE StripeSubscriptionId = @subscriptionId;`);
  }

  async markCancelAtPeriodEnd(subscriptionId, value) {
    const result = await pool.request()
      .input("subscriptionId", sql.NVarChar(128), subscriptionId)
      .input("value", sql.Bit, value)
      .query(`
        UPDATE dbo.CreatorSubscriptions
        SET CancelAtPeriodEnd = @value, UpdatedAt = SYSDATETIMEOFFSET()
        WHERE StripeSubscriptionId = @subscriptionId;`);
    return result.rowsAffected[0] === 1;
  }
}
