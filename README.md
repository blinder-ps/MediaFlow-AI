
  # Premium SaaS Dashboard UI

  This is a production-ready Premium SaaS Dashboard UI codebase.

  ## Running the code

  Run `npm i` to install the dependencies.

### Environment setup

- **Frontend**: copy `.env.example` to `.env`
- **Backend**: copy `api/.env.example` to `api/.env`

### Required Node Version

This project expects Node.js **20+** (see `.node-version`).

### Supabase Prerequisites

1. Create a Supabase project.
2. Set up **PostgreSQL** (database) connection and update `api/.env` `DATABASE_URL`.
3. Create a Storage bucket and set `SUPABASE_STORAGE_BUCKET` (default: `mediaflow-media`).
4. If you keep the bucket private, the API will generate signed URLs for media.

5. Set **xAI Grok** credentials in `api/.env`: `GROK_API_KEY` (and optionally `GROK_MODEL`, `GROK_API_BASE`). The AI worker uses Grok to generate media metadata after upload.

### Start the frontend

Run `npm run dev:web` (or `npm run dev`) to start the Vite dev server.

### Start the backend API

Run `npm run dev:api` to start the API server.

### Start both (recommended)

Run `npm run dev:all` to start frontend + backend together.

### Database (PostgreSQL + Prisma)

- Ensure you have Postgres/Supabase running and `api/.env` has a valid `DATABASE_URL`.
- Run `npm run db:migrate` to create/apply migrations and generate the Prisma client.
- Optional: run `npm run db:studio` to browse the DB with Prisma Studio

### Admin Bootstrap (JWT Login)

The backend expects an initial admin user for login.

- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_ROLE` in `api/.env`.
- Run `npm --prefix api run db:seed` (or `npm run db:seed` from the root).
