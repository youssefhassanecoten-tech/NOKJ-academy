# Setup

## Prerequisites

- Node.js 18+ (developed on Node 26)
- Docker + Docker Compose (optional, for the full stack)
- PostgreSQL 14+ (optional, for backend)

## Frontend only (no server required)

```bash
npx serve frontend -l 8080
```

Then open http://localhost:8080 and sign in with a demo account:

- `admin@nokj.com` / `admin123`
- `student@nokj.com` / `password123`
- `wilson@nokj.com` / `password123`
- `evans@nokj.com` / `password123`

Data is stored in the browser's `localStorage`, so reloads keep state and no
backend is needed.

## API mode (server-checked accounts)

Point the app at the API and sign-in, registration and sessions go to the
backend instead of the local copy. The app also writes its whole local database
to the server (`GET`/`PUT /api/state`), so two browsers can work on the same
demo. That sync is last-write-wins and is a demo shortcut, not the long-term
data layer — the entity endpoints in `docs/API.md` are that.

Add this to `frontend/index.html`, or set the globals before the scripts run:

```html
<meta name="nokj-api-base" content="https://api.example.com">
<meta name="nokj-signaling-url" content="wss://api.example.com/ws">
```

`NOKJ_SIGNALING_URL` is optional: with only an API base, the app assumes the
WebRTC hub is on the same host at `/ws`. Leave both empty to keep the demo build
working exactly as before.

The API needs `CORS_ORIGIN` to include the page's origin, and the account must
exist in the database (see the seeds) — the server does not fall back to the
demo passwords in the browser.

## Backend

```bash
npm install
cp .env.example .env        # then edit values
npm run dev:api
```

The API listens on http://localhost:3000 (see `PORT`).

### With no database installation

If `PGHOST` is not set, the API uses PGlite: a real PostgreSQL engine compiled
to WebAssembly that runs inside the API process. It applies
`database/schema.sql` and `database/seeds/dev.sql` at startup, so there is no
Postgres server, Docker, or `db:init` step. Set `PGHOST=postgres` (or
`DB_DRIVER=postgres`) to use a real PostgreSQL instead, as Docker Compose does.

By default that engine is in memory and loses everything on restart. Set
`PGLITE_DATA_DIR` to a directory to keep it on disk:

```bash
PGLITE_DATA_DIR=/srv/nokj/data npm start
```

This is the low-memory setup for a small server (a 2 GB Raspberry Pi handles 25
light users comfortably): no Docker, no separate database process, just Node and
Caddy. Put the data directory on an SSD rather than an SD card. For a complete
walkthrough including Raspberry Pi Imager settings, Caddy, systemd and DNS, see
[Raspberry Pi deployment](DEPLOY-PI.md).

Stop the API with a normal signal (`systemctl stop`, or Ctrl-C), not `kill -9`:
the server closes the database on SIGTERM/SIGINT, which is what flushes the
embedded engine's data to disk. The schema and dev seeds are safe to re-apply on
every start.

Check it in one command:

```bash
npm run smoke          # health, login, courses, shared state
```

### Run a shared-data demo on one machine

1. `npm run dev:api` — API on :3000 with the embedded database.
2. Add `<meta name="nokj-api-base" content="http://localhost:3000">` to
   `frontend/index.html`, then serve the frontend (`npx serve frontend -l 8080`).
3. Sign in as the teacher in one browser and as the student in another. The
   teacher's changes are written to the server; the student picks them up when
   they sign in.

Remember that `/api/state` is last-write-wins: refresh a browser after another
one has made changes, and do not rely on it for concurrent edits.

## Full stack with Docker

```bash
docker compose up --build
```

- Web: http://localhost:8080
- API: http://localhost:3000

The Postgres container initializes from `database/schema.sql` +
`database/seeds/dev.sql` on first run.

## Database manually

```bash
createdb nokj_academy
psql -d nokj_academy -f database/schema.sql
psql -d nokj_academy -f database/seeds/dev.sql
```

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | web + api together |
| `npm run dev:web` | static frontend server on :8080 |
| `npm run dev:api` | Express API on :3000 |
| `npm test` | integrity + syntax tests |
| `npm run lint` | JS-style checks |
| `npm run smoke` (in `backend/`) | API end-to-end, needs no services |
| `npm run backup` (in `backend/`) | copy the embedded database to a backup folder |
| `npm run test:load` | 25 concurrent API requests against `NOKJ_API_URL` |

## Troubleshooting

- PowerShell cannot run `npm.ps1` scripts? Use `npm.cmd`.
- `ERR_INVALID_PACKAGE_CONFIG` when running Node from a temp/global dir?
  Run from inside the repository (Node resolves the nearest `package.json`).