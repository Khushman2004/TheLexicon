# LearningService

LearningService runs on port `5004` by default and uses the same SQL Server database as AuthService and LibraryService. It validates the shared bearer-session token and scopes cards, goals, and review history to the signed-in user.

Install and start it from this directory:

```powershell
npm install
npm start
```

Apply the current schema with `npm run db:setup` from `Backend\LibraryService` before using the learning endpoints. LearningService reuses LibraryService's SQL adapter rather than adding a second SQL driver.

## Endpoints

All API paths are prefixed with `/api/learning` and require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/dashboard` | Due count, today's reviews, daily target, and current streak |
| GET | `/cards?dueOnly=true` | List this user's cards; optional due-only filter |
| GET | `/entries` | List owned words, phrases, and idioms available for study |
| POST | `/cards` | Add a card from an owned entry using `{ "entryId": 12 }` |
| DELETE | `/cards/:cardId` | Remove an owned card |
| POST | `/cards/:cardId/review` | Record a grade: `AGAIN`, `HARD`, `GOOD`, or `EASY` |
| PUT | `/goal` | Set `{ "dailyTarget": 10 }` (1–200) |

Review scheduling is an SM-2-style interval/ease-factor schedule. `AGAIN` schedules another review after ten minutes; the other grades schedule progressively longer intervals.

