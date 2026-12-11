# Paper Week

A calm, two-page weekly planner that looks and feels like an open **Hobonichi Weeks** spread.

- **Left page:** Monday to Sunday in tight day bands. Each day holds up to five checkable lines, plus a tiny weather and mood stamp.
- **Right page:** your top 3 for the week, a habit tracker grid, open space for reflection and notes, a mini month calendar and a weekly quote.
- Warm cream paper, a 3.55 mm graph grid, a book spine and a ribbon bookmark. Saturday is blue, Sunday is red.
- Flip weeks with `←` / `→`, jump to this week with `T`, search every week with `/` or `⌘K` / `Ctrl K`.
- **Carry over** pulls last week's unchecked items into this week. It's idempotent, so you'll never get duplicates.
- Everything auto-saves. Printing (or Save as PDF) gives you a clean landscape spread.

One Node process serves the UI and a JSON API, storing everything in a single SQLite file. It needs no external services.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, hand-written CSS |
| Backend | Node 24, Express 5, TypeScript, built-in `node:sqlite` (no native modules) |
| Tests | Vitest + Supertest (unit/API), Playwright (E2E against the production build) |
| Deploy | Multi-stage Dockerfile, docker-compose, Fly.io, Render, any container host |

## Local development

Requires Node 22.13+ (Node 24 recommended).

```bash
npm install
npm run dev          # API on :3001 (tsx watch) + Vite on :5173 with /api proxied
```

Open http://localhost:5173. On first start the API seeds the current week and the two before it with sample entries, so there's something to look at. Use `npm run seed -- --reset` to start over.

### Production build

```bash
npm run build        # dist/web (static UI) + dist/server (bundled API)
npm start            # http://localhost:3000, serves UI + /api + /healthz
```

### Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` (`/data` in Docker) | Where `paper-week.db` lives. Mount a volume here. |
| `SEED_ON_EMPTY` | `true` | Seed sample weeks when the database is empty |
| `STATIC_DIR` | `./dist/web` | Built frontend to serve |

## Tests

```bash
npm run typecheck
npm test                         # ISO week math, CRUD, carryover, search, /healthz
npx playwright install chromium  # once
npm run build && npm run test:e2e
npm run check                    # all of the above, in order
```

### CI

The GitHub Actions workflow lives at [`ci/github-actions-ci.yml`](ci/github-actions-ci.yml). It runs typecheck, unit/API tests, build, Playwright E2E and a Docker build + container smoke test. To turn it on, move it to `.github/workflows/ci.yml`. The bot account that pushed this repo can't write workflow files.

E2E tests boot the real production server against a fresh, seeded database in `.e2e-data/`. Set `PW_CHANNEL=chrome` to use an installed Google Chrome instead of Playwright's Chromium. `npm run screenshot` saves `preview.png`.

## API

| Method | Path | |
| --- | --- | --- |
| GET | `/healthz` | `{ status, db, version }` |
| GET | `/api/weeks/:isoWeek` | e.g. `2026-W50`. Creates the week if it's new. Returns days, priorities, habits with daily logs, notes, a quote and previous-week incomplete counts. |
| POST | `/api/weeks/:isoWeek/days/:day/entries` | `{ text, done? }`, day `0` (Mon) to `6` (Sun), max 5 per day |
| PATCH / DELETE | `/api/entries/:id` | `{ text?, done? }` |
| PUT | `/api/weeks/:isoWeek/days/:day/meta` | `{ mood?, weather? }` |
| PATCH | `/api/priorities/:id` | `{ text?, done? }` (three slots per week) |
| POST | `/api/weeks/:isoWeek/habits` | `{ name }` |
| PATCH / DELETE | `/api/habits/:id` | `{ name }` |
| PUT | `/api/habits/:id/days/:day` | `{ done }` |
| POST | `/api/weeks/:isoWeek/notes` | `{ text }` |
| PATCH / DELETE | `/api/notes/:id` | `{ text }` |
| POST | `/api/weeks/:isoWeek/carryover` | Idempotent carry-over from the previous ISO week |
| GET | `/api/search?q=` | Searches day entries, priorities and notes, newest week first |

New weeks copy their habit list from the most recent earlier week. Carried priorities fill empty top-3 slots first, and everything else lands on Monday (spilling into later days if Monday is full). A ledger remembers what was carried, so running it again never duplicates anything.

## Deploy

The app is one stateless container plus one persistent directory. Anything that runs a Docker image and can mount a volume at `/data` will work.

### Docker

```bash
docker compose up -d --build     # http://localhost:3000, data in the paper-week-data volume
# or
docker build -t paper-week .
docker run -p 3000:3000 -v paper-week-data:/data paper-week
```

The image runs as the non-root `node` user and has a `HEALTHCHECK` on `/healthz`. To reseed inside a container: `docker compose exec paper-week node dist/server/seed-cli.js --reset`.

### Fly.io

```bash
fly launch --copy-config --no-deploy   # choose an app name and region
fly volumes create paper_week_data --size 1
fly deploy
```

### Railway

Create a new project from this GitHub repo. Railway picks up the `Dockerfile` on its own. Add a volume mounted at `/data`, set `DATA_DIR=/data` and use `/healthz` as the healthcheck path. Railway injects `PORT`, and the server respects it.

### Render

Choose **New → Blueprint** and select this repo. `render.yaml` defines a Docker web service with a 1 GB disk at `/data` and a `/healthz` health check. Persistent disks need a paid instance.

### Anything else (ECS, Cloud Run, Azure Container Apps, Kubernetes, a VPS)

Build the image, expose port `3000` (or set `PORT`) and mount persistent storage at `/data`. SQLite wants a single writer, so run **one replica**. On platforms without persistent disks, such as Cloud Run, the data resets whenever the instance restarts.

## License

MIT
