# Deploy Lexicon

Use a Linux Docker Compose host with DNS pointing your domain to the host and inbound TCP 80 and 443 available. Caddy handles HTTPS and Socket.IO. The six API ports stay internal.

1. Provision a SQL Server database with a trusted TLS certificate. Allow connections from the application host through a private network or a restricted firewall. Use its DNS hostname in DB_SERVER. For existing data, back up and restore the database to the destination before applying the schema. Setup alone does not copy rows.
2. Copy .env.example to .env on the host, restrict access to the deployer and fill all fields. DOMAIN is a hostname without a scheme. Use a dedicated database login scoped to the app database. Set GROQ_API_KEY to a Groq Free Plan key. Stay on the free plan to avoid charges. Local PowerShell startup reads process environment variables, while Compose reads .env.
3. Run `docker compose build`. For schema setup supply a separate migration login with schema permissions through DB_USER and DB_PASSWORD in the shell, then run `docker compose run --rm library node Backend/LibraryService/scripts/setupDatabase.js`. Restore the runtime credentials before startup. Skip demo seeding.
4. Run `docker compose up -d` and check `docker compose ps` and `docker compose logs --tail 50`. Verify sign-in, library persistence, chat, and a quiz follow-up over HTTPS. Test speech with microphone permission. Payment processing requires separate Stripe configuration.
5. Before broad public access configure registration abuse controls and a shared usage limit if scaling beyond one learning process. The coach limit is per user per process and resets every minute.
