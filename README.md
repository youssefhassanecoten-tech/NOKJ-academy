# NOKJ Academy

All-in-one learning platform for schools: live classes, homework and tests, grades, classroom management, and budget tracking.

**Live demo:** <https://youssefhassanecoten-tech.github.io/NOKJ-academy/> — the demo accounts are listed on the sign-in screen.

## Features

- **Live classes** - Join teacher-hosted online sessions, screen sharing, real-time chat (WebRTC)
- **Smart tasks** - Homework, assignments and tests with file uploads, submissions and grading
- **Progress tracking** - Grades, attendance and per-course progress dashboards
- **Classroom** - Announcements, course materials and classroom pages
- **Admin tools** - Student management, courses, and budget (income/expenses)
- **Multi-language** - English and Russian (EN/RU)
- **Role-based access** - Admin, Teacher and Student views

## Demo accounts

| Role    | Email              | Password    |
| ------- | ------------------ | ----------- |
| Admin   | `admin@nokj.com`   | `admin123`  |
| Student | `student@nokj.com` | `password123` |
| Teacher | `wilson@nokj.com`  | `password123` |
| Teacher | `evans@nokj.com`   | `password123` |

## Current status

- **The app runs entirely in the browser by default.** Everything is stored in
  `localStorage`, so it works with no server — but the data belongs to one
  browser on one device. Two people on two computers do not see each other's
  courses, homework or grades.
- **Accounts can already come from the backend.** Set `NOKJ_API_BASE` (or a
  `<meta name="nokj-api-base">` tag) and sign-in, registration and sessions are
  checked by the API with a JWT. The app also writes its local database to the
  server, so two browsers can share a demo (last-write-wins). The API runs with
  **no database installation** — it uses an embedded PostgreSQL engine unless
  `PGHOST` is set. Entity endpoints for course rules are still the remaining
  step to a production data layer.
- **Live classrooms** use a WebRTC mesh with the signalling hub on `/ws`. They
  need the backend running and `NOKJ_SIGNALING_URL` (derived from the API base
  when unset) pointed at it.
- **Verification:** 530 automated checks (static, live, course rules, seeded
  course, guest walk, API mode) plus a Russian coverage audit and an API smoke
  test that needs no services. The world map now
  loads in a real browser engine; that check found and fixed a missing glyph
  source. Its library and fonts are bundled locally so it works without a
  foreign CDN; only the map tiles are fetched from OpenStreetMap. A visual pass
  is still recommended.

## Tech stack

- **Frontend** - HTML, CSS, vanilla JavaScript (no build step required)
- **Meetings** - WebRTC + WebSocket signalling hub
- **Backend** - Node.js, Express
- **Database** - PostgreSQL (primary) / MongoDB (optional)
- **Deployment** - Docker, Nginx
- **CI/CD** - GitHub Actions

## Repository layout

```
NOKJ-academy/
├── frontend/          # SPA: index.html, styles/, scripts/, pages/
├── backend/           # Express API (routes, controllers, models, middleware)
├── database/          # schema.sql, migrations/, seeds/
├── docs/              # Architecture, API, database, setup and user guides
├── task-constructor/  # Test builder tooling
├── meeting-room/      # WebRTC live-class room
├── analytics/         # Usage and grade analytics reports
├── tests/             # Integrity and regression test harness
├── scripts/           # Dev / build / deploy helpers
├── deployment/        # Nginx config, Dockerfiles
├── mobile/            # Mobile wrapper notes and plans
└── .github/           # CI workflows
```

## Quick start (frontend only)

The app is fully client-side (localStorage) and needs no server:

```bash
npx serve frontend -l 8080
# open http://localhost:8080
```

## Quick start (full stack, Docker)

```bash
docker compose up --build
# web:     http://localhost:8080
# api:     http://localhost:3000
```

The first start initializes the database from `database/schema.sql` and seed data.

## Manual backend setup

```bash
npm install
cp .env.example .env
npm run dev
```

See [docs/SETUP.md](docs/SETUP.md) for details.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Database](docs/DATABASE.md)
- [Setup](docs/SETUP.md)
- [User guide](docs/USER-GUIDE.md)
- [Contributing](docs/CONTRIBUTING.md)
- [Raspberry Pi deployment](docs/DEPLOY-PI.md)
- [Changelog](docs/CHANGELOG.md)

## License

Proprietary — all rights reserved. See [LICENSE](LICENSE) (English) and
[LICENSE.ru.md](LICENSE.ru.md) (Russian). The work may not be copied, modified,
distributed, sold, or used to create derivative or inspired works without prior
written permission. Third-party components keep their own licenses.

## Version history

- **v1.x** (single-file SPA) is preserved on the `v1-legacy` branch.
- **v2.x** (current `main`) is the modular monorepo restructure of the same app.