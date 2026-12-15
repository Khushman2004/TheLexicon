# The Lexicon

The Lexicon is a personal library for collecting words, phrases, reading notes, poetry, and research. It consists of a React frontend, six Node.js/Express backend services, and a Microsoft SQL Server database.

For the product vision and how the different areas fit together, read the [Product Concept](./PRODUCT_CONCEPT.md).

## Features

- Register, sign in, and sign out with email and password.
- Create multiple private libraries and rename them.
- Organize entries into five models:
  - **Words**
  - **Phrases & idioms**
  - **Reading spaces** for books, papers, and articles
  - **Poetry & drama** for poems, poetic devices, and plays
  - **Custom models & research** for custom models, theories, and research notes
- Search and sort entries; add, edit, and delete entries.
- Open a reading space's **Words**, **Phrases**, and **Custom theories** sections to keep notes with the book, paper, or article.
- Track reading status, progress, ratings, and reviews; structure notes into reusable blocks and templates.
- Navigate using bookmarkable URLs and browser back/forward controls.
- Review saved words and phrases with spaced repetition, daily goals, and streak tracking.
- Practice written and spoken communication with an optional, in-browser AI coach grounded in a selected personal library.
- Publish public, follower, or subscriber-only posts and browse a personalized in-app feed.

## Technology

- **Frontend:** React 18, React Router, Vite, Lucide icons, WebLLM/WebGPU local inference, and browser speech APIs
- **Backend:** Node.js ES modules, Express 5, Socket.IO
- **Database:** Microsoft SQL Server, accessed via `mssql`, `msnodesqlv8`, and Microsoft ODBC Driver 17 or 18

## Requirements

Install the following before starting:

- Node.js 22 or newer and npm
- Microsoft SQL Server Express (or another SQL Server instance)
- Microsoft ODBC Driver 17 or 18 for SQL Server
- Visual Studio C++ Build Tools if the native SQL driver needs to build from source

The backend defaults to SQL Server Express at `localhost\SQLEXPRESS`, uses Windows authentication, and connects to the `TheLexicon` database.

## Run from scratch on Windows

### 1. Create or update the database

For a SQL Server Express instance named `SQLEXPRESS`, apply the database script through Node.js. From PowerShell:

```powershell
cd D:\Lexicon\TheLexicon\Backend\LibraryService
npm install
npm run db:setup
npm run db:seed
```

The setup uses the current `DB_SERVER` and `DB_NAME` settings, creates or updates the database, preserves existing data, and is safe to rerun. SQL Server Management Studio is not required.

The seed command creates repeatable local demo accounts and sample library, reading, learning, publishing, social, community, and chat activity. Sign in as `lexicon_demo` with `LexiconDemo123!` (or any of the other seeded users listed in [`Backend/LibraryService/README.md`](Backend/LibraryService/README.md)). Set `SEED_DEMO_PASSWORD` before running `npm run db:seed` to choose another password for newly inserted seed accounts. Existing accounts and their passwords are not changed. The default credentials and public sample profiles are for local development only, not production.

### 2. Start all backend services

After installing dependencies in each service folder, start all six services from PowerShell:

```powershell
cd D:\Lexicon\TheLexicon
.\Backend\start-all.ps1
```

The script opens a separate terminal for each service so its output remains visible. It runs the database setup first. Close each terminal window to stop its service. To set a non-default SQL Server instance, set `$env:DB_SERVER` in the same PowerShell window before running the script.

To start services individually instead, use the commands below.

### 3. Start AuthService

Open a PowerShell terminal:

```powershell
cd D:\Lexicon\TheLexicon\Backend\AuthService
npm install
npm start
```

It listens at `http://localhost:5000` by default. Keep this terminal open.

### 4. Start LibraryService

Open a **second** PowerShell terminal:

```powershell
cd D:\Lexicon\TheLexicon\Backend\LibraryService
npm install
npm start
```

It listens at `http://localhost:5001` by default. Keep this terminal open too.

### 5. Start NetworkService

Open another PowerShell terminal:

```powershell
cd D:\Lexicon\TheLexicon\Backend\NetworkService
npm install
npm start
```

It listens at `http://localhost:5002` by default. It provides profiles, follows, saved public libraries, private-library access requests, and owner approvals.

### 6. Start ChatService

Open another PowerShell terminal:

```powershell
cd D:\Lexicon\TheLexicon\Backend\ChatService
npm install
npm start
```

It listens at `http://localhost:5003` by default. It provides persistent, live one-to-one chat and online presence for mutual followers.

### 7. Start LearningService

```powershell
cd D:\Lexicon\TheLexicon\Backend\LearningService
npm install
npm start
```

LearningService listens on `http://localhost:5004` and provides daily goals, spaced-repetition cards, and review streaks.

### 8. Start PublishingService

```powershell
cd D:\Lexicon\TheLexicon\Backend\PublishingService
npm install
npm start
```

PublishingService listens on `http://localhost:5005`. Free posts, feeds, reports, and moderation work without Stripe. Paid creator subscriptions require Stripe Connect configuration described in `Backend/PublishingService/README.md`.

All six services must use the **same database**. If needed, set the SQL Server Express instance in each backend terminal:

```powershell
$env:DB_SERVER = ".\SQLEXPRESS"
npm start
```

The environment variable applies only to that terminal session. NetworkService, ChatService, LearningService, and PublishingService reuse LibraryService's shared SQL adapter and do not install duplicate native SQL drivers.

### 9. Start the frontend

Open another PowerShell terminal:

```powershell
cd D:\Lexicon\TheLexicon\Frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies REST requests to all six services and `/socket.io` to ChatService.

### 10. Try the guided demo

The quickest way to understand the product is to load the sample data in step 1, start the services and frontend, then sign in:

```text
Username: lexicon_demo
Password: LexiconDemo123!
```

The seed also creates `maya_reads`, `arun_writes`, and `elena_poetry` with the same default password. Use a second browser profile or sign out and switch accounts to see how another person's libraries, profile, posts, and notifications differ. Seeded accounts that already existed keep their existing passwords.

Follow this path through the app:

1. **Start in Libraries.** Open **A Reader's Shelf** for populated, publicly discoverable examples. **My Library** is the private workspace. A library is the top-level container; the five models inside it are different ways to organize entries.
2. **Explore the five models.** Open the shelf, then use its navigation for **Words**, **Phrases & idioms**, **Reading spaces**, **Poetry & drama**, and **Custom research**. The sample includes standalone vocabulary, phrases, poems, plays, research notes, books, papers, and articles. The public shelf and model visibility settings control what other signed-in readers can discover.
3. **Follow one idea from reading to notes.** In **Reading spaces**, open *The Dispossessed*, *The Left Hand of Darkness*, or *How to Keep a Notebook*. The details screen demonstrates reading status, progress, ratings, and reviews. Open the entry's notes to see block-based notes, a reusable **Reading reflection** template, and a revision snapshot. Books, papers, and articles also have **Words**, **Phrases**, and **Custom theories** sections for notes tied to that reading.
4. **Turn saved words into practice.** Open **Learning**. The demo has due cards drawn from your own words and phrases, a five-card daily target, and review history across recent days. Choose a card, reveal its answer, and grade your recall. Reviews update the due schedule, goal progress, and streak.
5. **See the social loop.** Open **People & libraries** to find the other seeded readers, view their public profiles and shelves, follow them, and save a shelf. **Notifications** shows sample activity. **Community** contains a shared reading room and contributed vocabulary. **Messages** has a sample conversation and an incoming chat request; chat is intended for mutual followers.
6. **Publish to readers.** Open **Publishing** to see a reader feed, public and follower-only posts, and a saved draft under **Your drafts**. You can create your own post or edit the draft. The seed includes a paid subscriber-only sample, but it does not fabricate a subscription or payment. Paid checkout and payouts require Stripe setup as described in `Backend/PublishingService/README.md`.
7. **Make it yours.** Add a word or phrase, create a reading space, update its progress, and add notes. Then add that entry as a learning card. This is the core loop: **collect → organize → read and annotate → review → share with readers**.

The seed is additive and safe to rerun: it adds missing sample rows but does not reset your edits, reviews, or passwords. Run `npm run db:seed` from `Backend\LibraryService` to restore missing demo examples. The sample account is not an administrator, so the moderation queue remains limited to accounts you explicitly authorize.

### 11. Create your own account

Choose **Create account** in the app and enter a username, email, and password. Usernames must be 3–32 letters, numbers, or underscores; passwords must be 8–128 characters. Registration creates your account and initial private library. There is no default account unless you load the local demo seed.

Choose **Create account** in the app and enter a username, email, and password. Usernames must be 3–32 letters, numbers, or underscores; passwords must be 8–128 characters. Then sign in with that email and password. There is no preconfigured default account.

## Configuration

All backend services read these environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `DB_SERVER` | `localhost\SQLEXPRESS` | SQL Server instance |
| `DB_NAME` | `TheLexicon` | Database name |
| `DB_ODBC_DRIVER` | `ODBC Driver 17 for SQL Server` | Installed SQL Server ODBC driver |
| `PORT` | `5000` Auth; `5001` Library; `5002` Network; `5003` Chat; `5004` Learning; `5005` Publishing | Service port |

LibraryService also supports `DB_REQUEST_TIMEOUT_MS` (default `30000`). PublishingService supports `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `FRONTEND_URL`; leave Stripe keys unset to run free publishing only. All services use Windows trusted authentication and must use the same SQL Express instance and database.

The frontend's [`Frontend/.env.example`](Frontend/.env.example) documents optional settings:

- `*_SERVICE_TARGET` variables override Vite proxy targets.
- `VITE_*_API_URL` variables set API origins for deployed builds. Leave them blank for local proxy development.

For deployment, configure `CORS_ORIGINS` on all backend services to the exact frontend origin(s), comma-separated. ChatService must allow the frontend origin for Socket.IO. Do not use `*` for authenticated browser requests. Build the frontend after changing its `VITE_` variables.

## Project layout

```text
.
├── Backend/
│   ├── AuthService/       # Registration, login, sessions, user data
│   ├── LibraryService/    # Libraries, entry types, ownership and authorization
│   ├── NetworkService/    # Profiles, follows, discovery, private-library sharing
│   ├── ChatService/       # Persisted live chat and mutual-follower presence
├── LearningService/   # Spaced repetition, goals, and review history
└── PublishingService/ # Posts, paid subscriptions, reports, and moderation
├── Db/
│   └── TheLexicon.sql     # Idempotent database/schema setup and updates
├── Frontend/
│   ├── src/
│   │   ├── components/    # Authentication and create/edit dialogs
│   │   ├── pages/         # Library, model, and reading-space screens
│   │   ├── App.jsx        # Shared app state, shell, and client-side routes
│   │   ├── api.js         # Frontend API helpers
│   │   └── catalog.js     # Entry types and model metadata
│   └── README.md          # Frontend-specific setup and deployment notes
└── README.md
```

## How the application works

1. The frontend authenticates through AuthService. It stores the returned bearer token in browser local storage.
2. AuthService verifies credentials and persists users and hashed session tokens. Tokens expire after 24 hours; only token hashes are stored.
3. The frontend sends authenticated library requests to LibraryService. LibraryService checks the token against the shared database and scopes libraries and entries to the signed-in user.
4. LibraryService stores typed content in `dbo.LibraryEntries`; it also stores block notes, revision snapshots, and book progress.
5. NetworkService manages profiles and follow relationships. Private-library invitations are hashed, expire, and require owner approval before granting read-only access.
6. ChatService validates shared sessions and mutual follows for every conversation and message. Socket.IO pushes persisted messages and mutual-follower presence.
7. LearningService stores owner-scoped cards, review grades, goals, and streak history.
8. PublishingService serves posts and feed access, gates paid posts on active subscriptions, processes Stripe webhooks, and provides admin report moderation.
9. AI Practice provides a local vocabulary quiz from loaded library entries, spaced-repetition review, written coaching, and optional browser voice interaction. Quiz questions and exact-answer checks run in the browser and do not require the Qwen model. Conversation coaching runs the open-weight Qwen 2.5 0.5B model in a browser Web Worker using WebGPU. The page loads only a library explicitly selected by the signed-in user and retrieves relevant entries locally for each turn; chat and library excerpts are not sent to an AI backend. The shared writing checker flags a limited set of general language issues and possible matches to that selected library in authored text.

The local model is free to run and does not require an AI API key or separate backend service. Its first-use model download is served from Hugging Face and may be large; subsequent visits can use browser caching. It requires a recent WebGPU-capable browser/device. Voice input/output use browser speech APIs when available; speech recognition behavior and processing depend on the browser provider and may not be available in every browser.

The main frontend routes are:

| URL | Page |
| --- | --- |
| `/libraries` | List or create libraries |
| `/libraries/:libraryId` | Library home and model chooser |
| `/libraries/:libraryId/:modelId/:typeRoute?` | Model and entry-type pages |
| `/libraries/:libraryId/reading-spaces/:spaceId/details` | Reading-space sections |
| `/libraries/:libraryId/reading-spaces/:spaceId/sections/:sectionId` | Entries in a reading-space section |
| `/network` | Search readers, follow them, discover public libraries |
| `/profiles/:userId` | View a reader profile and public shelves |
| `/connections/:userId/followers` | View a profile's followers |
| `/connections/:userId/following` | View who a profile follows |
| `/notifications` | Review follows, private-library access requests/decisions, and incoming messages |
| `/saved` | View saved public libraries and approved private shares |
| `/share/:token` | Request owner-approved access to a private library |
| `/messages` | Live conversations with mutual followers |
| `/learning` | Daily goals, due learning cards, and review streaks |
| `/practice` | Written and voice practice with a local AI model and selected library context |
| `/publish` | Publish posts, discover creators, subscribe, and manage reports |
| `/welcome` | First-run setup checklist |

## API overview

AuthService (`http://localhost:5000`):

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `POST` | `/api/auth/register` | Create an account and initial library |
| `POST` | `/api/auth/login` | Sign in and receive a bearer token |
| `GET` | `/api/auth/me` | Get the current user |
| `POST` | `/api/auth/logout` | Revoke the current session |
| `POST` | `/api/auth/onboarding` | Mark the first-run onboarding checklist complete |

LibraryService (`http://localhost:5001`):

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET`, `POST` | `/api/libraries` | List or create libraries |
| `GET`, `PATCH` | `/api/libraries/:libraryId` | Get or rename a library |
| `GET` | `/api/libraries/:libraryId/entries` | List root entries or entries under a numeric `parentId` |
| `GET`, `PUT` | `/api/libraries/:libraryId/entries/:entryId/notes` | Read or save structured note blocks; each save snapshots the previous version |
| `GET`, `POST` | `/api/libraries/entry-templates` | List or save reusable block templates |
| `DELETE` | `/api/libraries/entry-templates/:templateId` | Delete one of your note templates |
| `GET`, `PUT` | `/api/libraries/:libraryId/reading-spaces/:entryId/progress` | Read or update reading status, percent, rating, and review |
| `GET`, `POST` | `/api/libraries/:libraryId/{words,phrases,idioms,books,papers,articles,poems,poetic-devices,plays,custom-models,theories,research,collections}` | List or create typed entries |
| `GET`, `POST` | `/api/libraries/:libraryId/reading-spaces` | List or create books, papers, and articles as reading spaces |
| `PATCH`, `DELETE` | `/api/libraries/:libraryId/:entryType/:entryId` | Update or delete a typed entry |
| `GET` | `/api/libraries/:libraryId/models` | List model visibility settings |
| `PATCH` | `/api/libraries/:libraryId/models/:modelKey` | Update model visibility |
| `GET` | `/api/libraries/public/libraries/:libraryId` | Read a public library |
| `GET` | `/api/libraries/public/libraries/:libraryId/models/:modelKey/entries` | Read a public model |
| `GET` | `/api/libraries/shared/:libraryId` | Read a public or owner-approved shared library |
| `GET` | `/api/libraries/shared/:libraryId/models/:modelKey/entries` | Read a public or explicitly shared model |

NetworkService (`http://localhost:5002`) provides authenticated profile editing/search, follows, public library discovery and saving, owner-approved private-library invitations, and notifications. ChatService (`http://localhost:5003`) provides authenticated conversation history and mutual-follower-only Socket.IO messages and online presence; incoming messages create notifications.

LearningService (`http://localhost:5004`) provides current-user learning cards, reviews, and daily goals under `/api/learning`.

PublishingService (`http://localhost:5005`) provides the in-app feed, post creation, creator subscription checkout, and reporting/moderation APIs under `/api/publishing`. Stripe-hosted paid subscriptions require Connect onboarding plus a configured webhook; see its README. Content moderation requires an administrator account. For local setup, promote an account using `UPDATE dbo.Users SET IsAdmin = 1 WHERE Username = N'your_username';`.

Except for `/health`, authenticated endpoints across LibraryService, NetworkService, and ChatService require `Authorization: Bearer <token>`; Socket.IO uses the same token in its handshake auth object. See the service READMEs for endpoint details and example payloads:

- [`Backend/AuthService/README.md`](Backend/AuthService/README.md)
- [`Backend/LibraryService/README.md`](Backend/LibraryService/README.md)
- [`Backend/NetworkService/README.md`](Backend/NetworkService/README.md)
- [`Backend/ChatService/README.md`](Backend/ChatService/README.md)
- [`Backend/LearningService/README.md`](Backend/LearningService/README.md)
- [`Backend/PublishingService/README.md`](Backend/PublishingService/README.md)
- [`Frontend/README.md`](Frontend/README.md)

## Build and health checks

Build the frontend:

```powershell
cd D:\Lexicon\TheLexicon\Frontend
npm run build
```

With the services running, check their health endpoints in a browser or with `curl`:

```text
http://localhost:5000/health
http://localhost:5001/health
http://localhost:5002/health
http://localhost:5003/health
http://localhost:5004/health
http://localhost:5005/health
```

## Troubleshooting

- **SQL Server unavailable:** Verify that the SQL Server service for `SQLEXPRESS` is running. If needed, start it from an elevated PowerShell terminal with `Start-Service -Name 'MSSQL$SQLEXPRESS'`. The default connection targets this instance; other SQL Server instances have separate databases and data.
- **Native SQL driver install fails:** Use Node.js 22 or newer and install the Visual Studio C++ Build Tools workload if npm falls back to compiling the driver.
- **Database not found or social tables missing:** Run `npm run db:setup` from `Backend\LibraryService` against the same SQL Server instance configured by `DB_SERVER`.
- **Library API returns `500`:** Check the LibraryService terminal for the underlying error. Verify that it is running and uses the same server/database as AuthService.
- **Frontend API request or chat connection fails:** Keep all six backend services running, check the Vite proxy targets, and confirm the backend ports.
- **Sign-in or registration fails:** Confirm the database script was applied and check the AuthService terminal.
