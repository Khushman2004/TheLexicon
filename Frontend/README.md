# The Lexicon Frontend

A responsive, route-based React app for six backend services. After signing in, each library has its own overview and separate pages for the five models: Words, Phrases & Idioms, Reading Spaces, Poetry & Drama, and Custom Models & Research.

## Run locally

Start AuthService, LibraryService, NetworkService, ChatService, LearningService, and PublishingService in separate terminals. They must use the same `TheLexicon` database and the updated `Db/TheLexicon.sql` schema. Their default ports are `5000` through `5005`, respectively.

From this directory:

```powershell
npm install
npm run dev
```

Vite serves the frontend at `http://localhost:5173`. Its development proxy forwards requests to all six services and the `/socket.io` WebSocket to ChatService, so the browser uses one origin locally.

Copy `.env.example` to `.env.local` to override proxy targets. Set the corresponding `*_SERVICE_TARGET` value when a service uses another host or port.

## Deployment

Set `VITE_AUTH_API_URL` and `VITE_LIBRARY_API_URL` to the origin of each deployed service before building. For example:

```text
VITE_AUTH_API_URL=https://auth.example.com
VITE_LIBRARY_API_URL=https://library.example.com
VITE_NETWORK_API_URL=https://network.example.com
VITE_CHAT_API_URL=https://chat.example.com
VITE_LEARNING_API_URL=https://learning.example.com
VITE_PUBLISHING_API_URL=https://publishing.example.com
```

Configure `CORS_ORIGINS` on all backend services to include the exact frontend origin (comma-separated for multiple origins), such as `https://lexicon.example.com`. ChatService must allow the frontend origin for Socket.IO/WebSocket connections too. Do not use `*` for the origin when sending authorization headers. Rebuild the frontend after changing its `VITE_` variables.

## Using the app

- Create an account or sign in. The bearer token is kept in browser local storage and cleared on sign out or when the API reports an expired session.
- Choose or create a library from the left navigation. The `/libraries` route lists all your libraries; each `/libraries/:libraryId` route has its own model overview.
- Open one of the five model pages from the sidebar. Each model and content type has a bookmarkable URL, and browser back/forward navigation works.
- Add, edit, and delete entries from the model pages. Open an entry's structured notes to add, rearrange, and reuse block templates; each save records a revision snapshot.
- Reading spaces are books, papers, or articles. Open a reading space to reach its Words, Phrases, and Custom theories subsections, then add notes within the appropriate section.
- Track a book, paper, or article's status, progress, rating, and review from its reading-space page.
- From a library overview, make the library and each model public or private independently. A public model is viewable only while its library is public.
- Use **Discover public** in the sidebar to browse other signed-in users' shared libraries and read their public models. Shared content is read-only.
- Open **People & libraries** to search and follow readers, view profiles, browse public libraries, and save a library to **Saved shelves**.
- Edit your profile at **Your profile**. Profile visibility controls whether the profile appears in people search.
- On a private library overview, create a time-limited invite URL. A signed-in recipient requests access; the owner approves or declines requests and can revoke access later. Approved private libraries are read-only and appear in **Saved shelves**.
- **Messages** are live between mutual followers only. Chat history is persisted; online presence is shown only to mutual followers.
- **Learning** turns your words, phrases, and idioms into spaced-repetition cards, daily goals, and review streaks.
- **Publishing** supports drafts, public/follower/subscriber-only posts, and a reader feed. Paid subscriptions require configured Stripe Connect and verified webhook credentials.
- New accounts start with a short onboarding checklist. Account recovery and email verification are not enabled until an email delivery provider is configured.
- Sign out from the clearly labeled control in the sidebar or top bar.

All library writes are authenticated and scoped to the owner by LibraryService. Public and approved private library reads, network features, and chat require authentication.
