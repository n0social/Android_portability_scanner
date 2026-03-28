# Mobile Portability Scanner — MVP

**Work in progress**

This repository contains an MVP scaffold for the Mobile Portability Scanner project.

Structure

- `backend/` — minimal Express API that exposes `/api/analyze` (stubbed/demo).
- `frontend/` — Vite + React + TypeScript frontend with a Three.js animated background.

Quick start (PowerShell)

```powershell
cd backend
npm install
npm start

# in a separate shell
cd frontend
npm install
npm run dev
```

Notes

- Backend runs on `http://localhost:4000` by default.
- Frontend runs on `http://localhost:3000` by default (Vite).
- Input: Frontend accepts a PC game name or a short description (engine, rendering features, native plugins) to evaluate portability to Android.
- The backend currently returns a demo/random analysis result for PC→Android portability; detectors and workers will be implemented next.

Caching & persistence

- This MVP supports Redis caching for external API calls (Steam). By default it will try to connect to `redis://127.0.0.1:6379`.
- Start a local Redis for development with Docker:

```powershell
docker run --rm -p 6379:6379 redis:7-alpine
```

- To use a remote Redis, set the `REDIS_URL` environment variable before starting the backend.
- For long-term storage (search index, canonical game records, user feedback, models) use a persistent database such as PostgreSQL — recommended for production.

Postgres (optional, recommended)

- You can run a local Postgres for development with Docker:

```powershell
docker run --rm -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:15-alpine
```

- The backend expects a Postgres connection at `postgresql://postgres:postgres@127.0.0.1:5432/portability` by default. Create the `portability` database and run the migration script:

The backend prefers a Postgres connection when `DATABASE_URL` or `PG_CONNECTION` is set. If you can run Postgres, follow these steps to initialize:

```powershell
# create the database (psql must be available) or use a DB client
psql -h 127.0.0.1 -U postgres -c "CREATE DATABASE portability;"

# initialize schema
cd backend
npm run db:init

# import Steam app list (optional, may take several minutes)
npm run db:import
```

No-Docker / simple local setup (recommended if you can't run Docker)

- The backend automatically falls back to a file-backed JSON store (`backend/data/apps.json`) when no Postgres connection is configured. This requires no DB or Docker — just Node.js.
- To populate the local JSON index from the Steam app list, run:

```powershell
cd backend
node scripts/import_steam_app_list.js
```

- That creates `backend/data/apps.json` and `backend/data/search_history.json`. After import the backend will serve local search results via `GET /api/local/search?q=...` and the frontend will prefer local results and fall back to live Steam search.


Next steps

- Implement detectors and worker sandboxing.
- Add persistent storage and job queue.
- Integrate engine-specific heuristics and real evidence extraction.
