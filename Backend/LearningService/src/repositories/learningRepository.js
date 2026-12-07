import { pool, sql } from "../database.js";

const CARD_SELECT = `
  SELECT c.Id AS id, c.SourceEntryId AS sourceEntryId, e.EntryType AS entryType,
    e.Title AS prompt, e.Content AS answer, c.EaseFactor AS easeFactor,
    c.IntervalDays AS intervalDays, c.Repetitions AS repetitions,
    c.DueAt AS dueAt, c.CreatedAt AS createdAt
  FROM dbo.LearningCards AS c
  INNER JOIN dbo.LibraryEntries AS e ON e.Id = c.SourceEntryId
  WHERE c.UserId = @userId`;

export class LearningRepository {
  async listCards(userId, dueOnly = false) {
    const result = await pool.request()
      .input("userId", sql.Int, userId)
      .input("dueOnly", sql.Bit, dueOnly)
      .query(`${CARD_SELECT}
        AND (@dueOnly = 0 OR c.DueAt <= SYSDATETIMEOFFSET())
        ORDER BY c.DueAt, c.Id;`);
    return result.recordset;
  }

  async listAvailableEntries(userId) {
    const result = await pool.request()
      .input("userId", sql.Int, userId)
      .query(`
        SELECT e.Id AS id, e.LibraryId AS libraryId, l.Name AS libraryName,
          e.EntryType AS entryType, e.Title AS title, e.Content AS content
        FROM dbo.LibraryEntries AS e
        INNER JOIN dbo.Libraries AS l ON l.Id = e.LibraryId
        WHERE l.UserId = @userId AND e.EntryType IN (N'WORD', N'PHRASE', N'IDIOM')
        ORDER BY e.Title;`);
    return result.recordset;
  }

  async addCard(userId, entryId) {
    const transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      const source = await new sql.Request(transaction)
        .input("userId", sql.Int, userId)
        .input("entryId", sql.Int, entryId)
        .query(`
          SELECT e.Id AS id
          FROM dbo.LibraryEntries AS e
          INNER JOIN dbo.Libraries AS l ON l.Id = e.LibraryId
          WHERE e.Id = @entryId AND l.UserId = @userId
            AND e.EntryType IN (N'WORD', N'PHRASE', N'IDIOM');`);
      if (!source.recordset.length) {
        await transaction.rollback();
        return null;
      }
      await new sql.Request(transaction)
        .input("userId", sql.Int, userId)
        .input("entryId", sql.Int, entryId)
        .query(`
          IF NOT EXISTS (
            SELECT 1 FROM dbo.LearningCards WITH (UPDLOCK, HOLDLOCK)
            WHERE UserId = @userId AND SourceEntryId = @entryId
          )
            INSERT INTO dbo.LearningCards (UserId, SourceEntryId)
            VALUES (@userId, @entryId);`);
      await transaction.commit();
      const result = await pool.request()
        .input("userId", sql.Int, userId)
        .input("entryId", sql.Int, entryId)
        .query(`${CARD_SELECT} AND c.SourceEntryId = @entryId;`);
      return result.recordset[0];
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async removeCard(userId, cardId) {
    const result = await pool.request()
      .input("userId", sql.Int, userId)
      .input("cardId", sql.Int, cardId)
      .query(`
        DELETE FROM dbo.LearningCards WHERE Id = @cardId AND UserId = @userId;
        SELECT @@ROWCOUNT AS deleted;`);
    return result.recordset[0].deleted === 1;
  }

  async review(userId, cardId, grade) {
    const transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      const card = await new sql.Request(transaction)
        .input("userId", sql.Int, userId)
        .input("cardId", sql.Int, cardId)
        .query(`
          SELECT Id AS id, EaseFactor AS easeFactor, IntervalDays AS intervalDays,
            Repetitions AS repetitions
          FROM dbo.LearningCards WITH (UPDLOCK, HOLDLOCK)
          WHERE Id = @cardId AND UserId = @userId;`);
      const current = card.recordset[0];
      if (!current) {
        await transaction.rollback();
        return null;
      }

      const ease = Math.max(1.3, Math.min(3, Number(current.easeFactor)
        + (grade === "EASY" ? 0.15 : grade === "HARD" ? -0.15 : grade === "AGAIN" ? -0.2 : 0)));
      const repetitions = grade === "AGAIN" ? 0 : current.repetitions + 1;
      const interval = grade === "AGAIN" ? 0
        : grade === "HARD" ? Math.max(1, Math.round((current.intervalDays || 1) * 1.2))
          : grade === "EASY" ? Math.max(4, Math.round((current.intervalDays || 1) * ease * 1.3))
            : repetitions === 1 ? 1 : repetitions === 2 ? 6
              : Math.max(1, Math.round((current.intervalDays || 6) * ease));
      const delayMinutes = grade === "AGAIN" ? 10 : null;

      await new sql.Request(transaction)
        .input("cardId", sql.Int, cardId)
        .input("userId", sql.Int, userId)
        .input("ease", sql.Decimal(4, 2), ease)
        .input("interval", sql.Int, interval)
        .input("repetitions", sql.Int, repetitions)
        .input("delayMinutes", sql.Int, delayMinutes)
        .input("grade", sql.NVarChar(12), grade)
        .query(`
          UPDATE dbo.LearningCards
          SET EaseFactor = @ease, IntervalDays = @interval, Repetitions = @repetitions,
            DueAt = CASE WHEN @delayMinutes IS NOT NULL
              THEN DATEADD(MINUTE, @delayMinutes, SYSDATETIMEOFFSET())
              ELSE DATEADD(DAY, @interval, SYSDATETIMEOFFSET()) END
          WHERE Id = @cardId AND UserId = @userId;
          INSERT INTO dbo.LearningReviews (CardId, UserId, Grade)
          VALUES (@cardId, @userId, @grade);`);
      await transaction.commit();
      return { nextDueAt: new Date(Date.now() + (delayMinutes ? delayMinutes * 60000 : interval * 86400000)), intervalDays: interval };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getDashboard(userId) {
    const result = await pool.request()
      .input("userId", sql.Int, userId)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.LearningGoals WHERE UserId = @userId)
          INSERT INTO dbo.LearningGoals (UserId) VALUES (@userId);
        SELECT COUNT(*) AS dueCount FROM dbo.LearningCards
        WHERE UserId = @userId AND DueAt <= SYSDATETIMEOFFSET();
        SELECT COUNT(*) AS reviewedToday FROM dbo.LearningReviews
        WHERE UserId = @userId AND CONVERT(date, ReviewedAt) = CONVERT(date, SYSDATETIMEOFFSET());
        SELECT DailyTarget AS dailyTarget FROM dbo.LearningGoals WHERE UserId = @userId;
        SELECT DISTINCT CONVERT(char(10), ReviewedAt, 23) AS reviewDate
        FROM dbo.LearningReviews WHERE UserId = @userId ORDER BY reviewDate DESC;
        SELECT CONVERT(char(10), SYSDATETIMEOFFSET(), 23) AS today;`);
    const dates = result.recordsets[3].map((row) => row.reviewDate);
    const today = result.recordsets[4][0].today;
    let streak = 0;
    const currentDate = new Date(`${today}T00:00:00Z`);
    if (dates[0] !== today) currentDate.setUTCDate(currentDate.getUTCDate() - 1);
    for (let day = 0; day < dates.length; day += 1) {
      const expected = new Date(currentDate);
      expected.setUTCDate(expected.getUTCDate() - day);
      if (dates[day] !== expected.toISOString().slice(0, 10)) break;
      streak += 1;
    }
    return {
      dueCount: result.recordsets[0][0].dueCount,
      reviewedToday: result.recordsets[1][0].reviewedToday,
      dailyTarget: result.recordsets[2][0].dailyTarget,
      streak,
    };
  }

  async updateGoal(userId, dailyTarget) {
    await pool.request()
      .input("userId", sql.Int, userId)
      .input("dailyTarget", sql.Int, dailyTarget)
      .query(`
        UPDATE dbo.LearningGoals SET DailyTarget = @dailyTarget, UpdatedAt = SYSDATETIMEOFFSET()
        WHERE UserId = @userId;
        IF @@ROWCOUNT = 0 INSERT INTO dbo.LearningGoals (UserId, DailyTarget) VALUES (@userId, @dailyTarget);`);
    return { dailyTarget };
  }
}
