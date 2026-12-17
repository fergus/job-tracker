# AGENTS.md — Job Application Tracker

This file is the source of truth for AI coding agents working on this repository. If something here conflicts with a general assumption, this file wins.

---

## Project Overview

Job Application Tracker is a multi-user single-page web application for tracking job applications through a pipeline (Interested → Applied → Screening → Interview → Offer → Accepted/Rejected). It is self-hosted, designed for deliberate job seekers, and scoped per-user via email identity. Admins can view all users' data read-only.

The project ships as a single Docker image. In production it runs behind `oauth2-proxy` (OIDC via PocketID). The Express server serves both the REST API and the pre-built Vue SPA static files.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Vue 3, Vite, Tailwind CSS 4, Axios, `vuedraggable`, `marked`, `dompurify` |
| Backend | Node.js 20+, Express 5, `better-sqlite3`, `multer`, `helmet`, `express-rate-limit`, `zod` |
| Database | SQLite (WAL mode enabled) |
| Auth | OAuth2-proxy (browser) + Bearer API keys (programmatic) |
| MCP | `@modelcontextprotocol/server` and `@modelcontextprotocol/node` (SDK v2) on port 3001; tests use `@modelcontextprotocol/client` |
| Build | Docker multi-stage build (node:26-alpine) |
| CI/CD | GitHub Actions — test, then build/push to GHCR on version tags |

There is **no TypeScript**. Server code uses CommonJS; client code uses ES modules (`"type": "module"`).

---

## Project Structure

```
job-tracker/
├── client/                  # Vue 3 frontend
│   ├── src/
│   │   ├── api.js           # Axios HTTP client — ALL API calls live here
│   │   ├── App.vue          # Root component; owns the `applications` ref
│   │   ├── main.js          # Vue entry point
│   │   ├── assets/
│   │   │   └── main.css     # Tailwind CSS entry + design tokens + animations
│   │   ├── components/      # All .vue components (PascalCase)
│   │   └── composables/     # Reusable composition functions (e.g. useToast.js)
│   ├── public/              # Static assets (logo.svg, favicons, manifest)
│   ├── index.html           # SPA shell
│   ├── vite.config.js       # Vite + Tailwind plugin; proxies /api to localhost:3000
│   ├── generate-icons.js    # Sharp-based script that generates PNG favicons from logo.svg
│   └── package.json
├── server/                  # Express backend
│   ├── index.js             # Entry point: starts HTTP + MCP servers
│   ├── app.js               # Express app setup (middleware, routes, static files, CSP)
│   ├── db.js                # SQLite setup, table creation, migrations, prepared statements
│   ├── mcp.js               # MCP server definition and HTTP transport
│   ├── skills/              # MCP skills, one <name>/SKILL.md each
│   ├── middleware/
│   │   └── auth.js          # Bearer API key or X-Forwarded-Email OAuth auth
│   ├── routes/
│   │   ├── applications.js  # Application CRUD, notes, attachments, CV/cover-letter
│   │   └── keys.js          # API key management (OAuth-only)
│   ├── services/
│   │   └── applications.js  # Business logic + validation (ServiceError class)
│   ├── test/
│   │   └── api.test.js      # Node built-in test runner + supertest
│   └── package.json
├── Dockerfile               # Multi-stage: build client → runtime server
├── docker-compose.yml       # App + oauth2-proxy stack
├── docker-entrypoint.sh     # Fixes volume ownership, execs server as nodejs user
├── .env.example             # Environment variable template
├── .github/workflows/
│   └── build.yml            # CI: test → docker build → push on v* tags
├── package.json             # Root orchestrator (dev scripts, version bump helpers)
└── docs/                    # Architecture diagrams, screenshots, planning docs, documented solutions (docs/solutions/)
```

`docs/guide/` — the user and operator guide (install, using the app, MCP tools, data flows, iPhone contacts). `README.md` is a short pitch plus quick start that links here; when a change alters user-visible behavior, configuration or an MCP tool, update the matching guide page, not the README.

`docs/solutions/` — documented solutions to past problems (bugs, best practices, workflow patterns), organized by category with YAML frontmatter (`module`, `tags`, `problem_type`). Relevant when implementing or debugging in documented areas.

---

## Build and Test Commands

Install dependencies (server and client are separate):

```bash
cd server && npm install && cd ..
cd client && npm install && cd ..
```

Development (run in two terminals):

```bash
npm run dev:server   # Express API on :3000
npm run dev:client   # Vite dev server on :5173 (proxies /api to :3000)
```

Build the frontend:

```bash
npm run build:client
```

Run tests:

```bash
cd server && npm test           # backend API tests
cd server && npm run lint       # server lint (client: cd client && npm run lint)
npm run build:client && cd client && npm run test:e2e   # frontend E2E tests
```

The backend **does not auto-restart** in dev. Stop and re-run `npm run dev:server`, or use `npx nodemon server/index.js`.

### Version bumping (keeps root + client + server in sync)

```bash
npm run version:patch   # or version:minor / version:major
```

---

## Local Development

- Open `http://localhost:5173`.
- Vite proxies `/api` to the Express server on `:3000`.
- In dev mode, if `X-Forwarded-Email` is absent, auth middleware falls back to `dev@localhost`.
- To simulate a specific user, send `X-Forwarded-Email: alice@example.com`.
- The SQLite database is created at `data/job-tracker.db` (relative to repo root).

---

## Architecture Notes

### State Management (Frontend)

All application state lives as a flat `applications` ref in `App.vue`. There is **no Vuex/Pinia** store.

- Child components receive data via props.
- Child components emit events for mutations.
- `App.vue` handles events → calls API → reloads list → updates `selectedApp` for open panels.

The board is keyed on `stage` and `state`, never on a status: open records sit in the Interested, Applied, Responded and Interview columns (the last holds interview and offer), and one Closed column holds every closed record with its close reason shown on the card. A drop on Closed opens `CloseReasonPicker` (all seven reasons; Escape returns the card to its column and saves nothing); a closed card dropped on an open column reopens at that stage. The application panel's stage bar offers the five open stages plus Close, which opens the same picker, so Accepted is reached as a close reason. Undo on both surfaces restores the previous stage, state and reason through `updateApplication`.

UI preferences are stored in `localStorage` — `compactHeader` (`jobtracker_compact_header`, initialised from viewport width), the show-closed toggle and the timeline sort. The section (Today/Pipeline/People) and the lens (Board/Timeline) are **not** persisted: both reset to Today, with Pipeline on Board, on reload.

### Event Flow

```
Child component
  └─ emits event (e.g. 'stage-change', 'notes-changed')
      └─ App.vue handler
          ├─ calls API
          ├─ reloads applications list
          └─ updates selectedApp ref (for open detail modals)
```

### Styling

- Tailwind CSS 4 with the `@tailwindcss/vite` plugin. **No `tailwind.config.js` or PostCSS config.**
- Custom design tokens (colors, fonts, motion) are defined in `client/src/assets/main.css` inside `:root` and `@theme inline`.
- Colors use OKLCH. Stage colours are semantic (e.g. `--stage-interested`, `--stage-applied`).
- Both light and dark modes are first-class (`prefers-color-scheme: dark`).
- Motion is purposeful and respects `prefers-reduced-motion: reduce`.
- Utility classes are applied directly in templates. No CSS-in-JS.

### Modals / Overlays

- `SidebarMenu` sits at `z-40`.
- Application modals (`ApplicationPanel`, detail view) sit at `z-50`.
- `ContactPanel` sits at `z-[55]`: it stacks over the application panel it is opened from, rather than replacing it, so closing it returns you to the record.
- Body scroll is locked (`document.body.style.overflow = 'hidden'`) while sidebar or a modal is open on mobile.

---

## Database and Migrations

SQLite with WAL mode and foreign keys enabled.

- **Auto-creation**: Tables are created on startup via `CREATE TABLE IF NOT EXISTS` in `server/db.js`.
- **Column migrations**: New columns are added via `ALTER TABLE` guarded by `PRAGMA table_info` checks, also in `server/db.js`.
- **One-shot migrations**: Recorded in `_migrations` table so they run once (e.g. the `cv_to_attachments` backfill). They must finish before `db.js` returns: async work started at module load and not awaited is banned by server lint. Slow or async backfills belong in `server/scripts/` and are run by hand (e.g. `backfill-extracted-text.js` for attachments with no extracted text).
- **Destructive changes** (renaming/dropping columns) must be handled manually or by recreating the database.
- To reset: `rm data/job-tracker.db` and restart the server.

### Tables

- `users` — `email`, `first_seen_at`, `last_seen_at`
- `applications` — job details, dates, salary, location, CV/cover letter paths, `user_email`, plus the split fields: `stage` (how far it got), `state` (`open`/`closed`), `close_reason`, and `record_type` (`application`/`lead`)
- `contacts` — people in the search (recruiters, referrers, hiring managers), scoped by `user_email`. `linkedin_url` is an optional `http(s)` address (max 500 chars, empty means null), set by hand, by `create_contact`/`update_contact`/`convert_application_to_contact`, or from the connection's profile URL on promotion; a connection whose imported URL fails that check still promotes, with it null
- `connections` — the user's imported LinkedIn network (from the data export's `Connections.csv`), scoped by `user_email` and deduped on the profile URL. Kept apart from `contacts` on purpose: an export is thousands of rows and nearly all are people the user will never chase. `company_key` is the normalised employer (lower-case, punctuation folded, legal-form words such as `Pty Ltd` dropped) and is how a record's company matches a connection; matching is exact on that key, never fuzzy. A connection becomes a contact only when promoted, which stamps `contacts.source_connection_id` so promoting twice reuses the contact.
- `contact_links` — joins a contact to a record with a `relation`; cascade-deletes from both sides
- `contact_notes` — interaction log per contact: `content` plus `occurred_at` (when it happened, not when it was typed), `updated_at` (null until the note is corrected) and `hidden_at`; cascade-deletes with the contact
- `_row_backups` — original row JSON (plus its notes, attachments and contact links) for any row a destructive operation removes. There is **no automated restore path**: the backup makes a conversion recoverable by hand, and keeps the orphaned-file sweep from deleting the row's uploads. Treat "reversible" as "the data is still there", not "there is an undo button".
- `stage_notes` — per-application notes with stage and markdown content, plus `updated_at` and `hidden_at`
- **Deleting a note of either kind is a hide, not a delete.** Both note tables carry a nullable `hidden_at`, and a delete stamps it rather than removing the row. A hidden note is absent from every read — the API, MCP, the context assembled for document generation, and the prose carried across when an application is converted into a contact — and no tool, endpoint or flag brings it back. The row surviving *is* the recovery story; getting one back means going into the database by hand. Every stage-note read goes through `visibleStageNotes` / `visibleStageNote` in `server/services/stage-notes.js`, so add new readers there rather than writing a fresh `SELECT`. The one deliberate exception is the conversion backup, which captures every row including hidden ones, because a backup that omits them would not make the conversion reversible.
- `attachments` — generic file attachments (cascade-delete with application)
- `api_keys` — hashed keys per user, with label and last-used tracking. `scope` is null for a full-access key and `contacts` for a phone-only key, which only the CardDAV routes accept
- `_migrations` — tracks one-shot data migrations

---

## Auth and Security

Auth middleware (`server/middleware/auth.js`) supports two methods:

1. **Bearer token (API key)**: `Authorization: Bearer <token>`. The token is HMAC-SHA256 hashed with `SERVER_API_KEY_SECRET` and looked up in `api_keys`. Sets `req.userEmail`, `req.isAdmin = false`, `req.authMethod = 'api_key'`. Cannot be used for key management endpoints.
2. **OAuth (browser)**: Production requires `X-Forwarded-User` and `X-Forwarded-Email` headers (injected by oauth2-proxy). Dev falls back to `dev@localhost` if headers are absent. Sets `req.isAdmin` based on `ADMIN_EMAILS` env var.

### Phone address book (CardDAV)

`/carddav/` (and the `/.well-known/carddav` redirect) is a read-only CardDAV address book of the People list for an iPhone. It is mounted in `server/app.js` **before** `authMiddleware` and authenticates itself: HTTP Basic, username ignored, password a key with `scope = 'contacts'`. A full-access key, an unknown key or none gets a 401 Basic challenge; every write method gets 403. It reaches the app because `docker-compose.yml` adds `carddav(/.*)?` and `\.well-known/carddav` to the end-anchored `OAUTH2_PROXY_SKIP_AUTH_ROUTES` pattern; a test runs that real pattern against sample paths, so keep the whole subtree matching.

**Every place that looks up a key must enforce scope.** `server/lib/apiKeySecret.js` owns it: `resolveApiKey` (used by REST Bearer auth in `middleware/auth.js` and by MCP) returns null for a scoped key, and `resolveApiKeyWithScope` is what the address book uses. Never query `db.getApiKeyByHash` directly from a new caller.

A person gets a card when their email or phone is non-empty (`listPhoneContacts` in `services/contacts.js`); the card (`lib/vcard.js`) shows name, role, employer, email, phone, LinkedIn URL and a `<PUBLIC_URL or request origin>/?contact=<id>` link, and nothing from notes or follow-ups. Its ETag hashes what it shows, so no timestamp may be added to a card.

### Security Practices

- `helmet` with a strict CSP (no external scripts; fonts from Google).
- Rate limiting on `/api` (default 100 req/min) and upload endpoints (default 20 req/min). The `/api/events` stream is exempt from the `/api` budget and has its own, counted in connection opens (`RATE_LIMIT_EVENTS`, default 60/min); the client also spaces reconnect refetches at least 15s apart (`RECONNECT_REFETCH_MIN_MS`), so a flapping stream cannot use up the board's budget.
- `trust proxy` enabled for Express behind a reverse proxy.
- File uploads are restricted to `.pdf`, `.doc`, `.docx`, `.md`, `.txt`, max 10 MB.
- `safePath()` prevents directory traversal for uploaded files.
- Fetching a job posting (`services/fetch-jd.js`) connects only to public addresses. `job_posting_url` is caller-controlled, so the check runs inside the socket's DNS lookup (the address checked is the address dialled) and redirects are followed by hand, each hop re-checked, up to `JD_FETCH_MAX_REDIRECTS`. Do not swap it back to `fetch()`, which offers no hook between resolving and connecting.
- `SERVER_API_KEY_SECRET` is **required** in production; hard-fail on startup if missing.
- Admin users can view and download any user's applications/attachments (audit-logged), but **cannot** create, update, or delete other users' records.

---

## API Conventions

- Base path: `/api`
- All JSON bodies are scoped to the authenticated user via `req.userEmail`.
- Admin can pass `?all=true` on list endpoints to view all users' data.
- A stage write through `PUT /api/applications/:id` (or `update_application`) stamps that stage's `*_at` date when the stage changes or a closed record is reopened; re-saving the stage it is already at does not overwrite the date. Closing stamps `closed_at`.
- **`status` is gone.** The legacy column has been dropped from the table (migration `drop_legacy_status`) and no response carries it. A record is described by `stage`, `state`, `close_reason` and `record_type`. Create takes `stage` (default `interested`) and `record_type` and always creates an open record; a stage of `applied` or beyond makes it an application whatever `record_type` says. A `status` argument on list, create or update (REST query/body or MCP argument) fails with a 400 naming the replacement fields rather than being ignored. `PATCH /api/applications/:id/status` and the `update_status` MCP tool no longer exist. Stage notes keep their own stage list (`NOTE_STAGES`), which includes `accepted` and `rejected`.
- **Contacts are ordered by what is owed, then by who is going cold.** `GET /api/contacts` sorts commitments first by `next_action_at`, then everyone without one by `last_contacted_at` ascending (longest quiet first), with the never-contacted last and name as the final tiebreak. Every contact carries `days_since_contact`, derived the same way `follow_up_days` is — null when never contacted, and clamped to zero rather than going negative for a date in the future.
- **One follow-up model, shared.** `server/lib/followup.js` owns the instance timezone (`INSTANCE_TIMEZONE`, falling back to `TZ` then UTC) and the `overdue`/`due`/`upcoming` derivation. Contacts and applications both consume it; neither adds a second. Never recompute the classification in a caller — the API returns `follow_up_state` and `follow_up_days`. Applications carry `next_action_at` (a calendar date, set or cleared with `null` on create/update) and `next_action` (free-text wording of the step, up to 500 characters, set or cleared the same way and independent of the date) and filter by state via `follow_up_state` on `GET /api/applications` (comma-separated) and `list_applications` (array) — use `overdue,due` for what needs chasing. A write whose only fields are `next_action_at` and/or `next_action` does not bump `updated_at`, so `updated_since` polling will not see a follow-up-only change; query by `follow_up_state` instead. **Closing an application clears both halves of its next step, by default** — any write that leaves the record closed (`state: closed` or a close-reason edit) nulls `next_action_at` and `next_action`, and reopening does not restore them. Each user can turn this off in Settings (`clear_next_step_on_close` on `GET`/`PUT /api/me/settings`, stored on `users`; null means the default, on). With it off, the step stays on the closed record, Today still hides it, and reopening brings it back. The setting is read inside `updateApplication`, so every close path (board, panel, REST, MCP) honours it; `PUT` is browser-only, like the profile. A date written to an already-closed record afterwards is kept (a deliberate re-check), so `follow_up_state` alone can return closed records; add `state=open` to match Today.
- **LinkedIn connections** are imported by `POST /api/connections/import` (a `text/csv` body, up to 5 MB; the notes above the header and rows with no name or profile URL are skipped, and a re-import updates rows in place). `GET /api/connections` takes `company`, `query`, `limit`, `offset`; `GET /api/connections/for-application/:id` returns the people at a record's company; `POST /api/connections/:id/promote` makes a contact (optionally linked to `application_id`); `DELETE /api/connections` clears the user's import and keeps contacts already promoted. Own data only: there is no admin view of someone's network, and no import tool over MCP.
- **`GET /api/today` is the Today queue.** One list, ordered by the server, of every open application or lead and every contact whose `next_action_at` falls on or before seven days from today in the instance timezone. Each item carries `kind` (`application`/`contact`), `id`, `title`, `subtitle`, `record_type` (applications only), `next_action`, `next_action_at`, `follow_up_state` and `follow_up_days`, applications also `connection_count` (how many imported connections work at the record's company); admins with `?all=true` also get `user_email`. Order is date ascending, then title, kind and id. Clients bucket by `follow_up_state` and never re-sort. It is read-only: snoozing writes through the application or contact update endpoints.
- **`last_contacted_at` is derived from the interaction log, never typed.** `add_contact_note` advances it, and only forwards, so writing up an old call cannot make a relationship look staler than it is. Editing and deleting an interaction obey the same rule: re-dating one forwards advances the date, but re-dating it backwards leaves it alone, and withdrawing one never moves it. A contact can therefore show a last-contacted date that no visible interaction accounts for. That is deliberate, not drift — the field is maintained by comparison, and nothing recomputes it from `MAX(occurred_at)` over the surviving log. The alternative was considered and rejected: no write should be able to make a relationship look staler than it already looked.
- **`next_action_at` is the opposite: an explicit commitment, never derived.** It changes only when a write names it, so no note, stage change or edit can silently discard it. Write it on `create_contact`, `update_contact`, or `add_contact_note` — the last of these is the one to reach for, since the moment you log a call is the moment you know when to chase next. The pair `next_action_at`/`next_action` moves independently: re-wording the commitment leaves its date alone, and an explicit `null` on either clears just that half.
- **`record_type` is stored, not derived.** An explicitly set `record_type` is the operator's statement about what a record is, and no later write overturns it. It is derived only when null, and auto-promoted from `lead` to `application` only when that same write advances the stage past `applied`. A record parked at a stage beyond `applied` therefore keeps its `lead` type across close and reopen.
- The status split was applied to production on 2026-08-16 and its backfill code is removed. See `docs/plans/completed/2026-08-12-002-refactor-pipeline-schema-split-plan.md` and `docs/plans/2026-10-14-0733-refactor-remove-legacy-status-plan.md`.
- `PATCH /api/applications/:id/dates` allows manual editing of stage date fields (pass `null` to clear).
- Create application accepts `multipart/form-data` (allows CV + cover letter upload). Update accepts `application/json`.
- API key auth uses `application/json` for create/update (not multipart).

See `ARCHITECTURE.md` and `DEVELOPING.md` for the full endpoint reference.

---

## Testing Instructions

The project uses Node.js built-in `node:test` with `supertest`.

```bash
cd server && npm test
```

Tests run against an **in-memory** database (`DB_PATH=:memory:`) with rate limiting disabled.

**Backend tests** (`server/test/api.test.js`) use Node.js built-in `node:test` with `supertest`.

**Frontend E2E tests** (`client/e2e/`) use Playwright to verify view rendering in a real browser — they catch DOM/transition issues that unit tests miss. Specs import `test` and `expect` from `client/e2e/fixtures.js` (lint enforces it), whose console guard fails any test that logs a browser console error or uncaught page error -- CSP violations included. A test that triggers one on purpose declares it with `consoleGuard.allow(/pattern/)`.

Quick smoke test via curl (dev mode):

```bash
curl -s http://localhost:3000/api/applications -H 'X-Forwarded-Email: dev@localhost' | jq
```

---

## CI/CD and Deployment

GitHub Actions workflow (`.github/workflows/build.yml`):

1. **Test job**: installs server and client deps with `npm ci`, audits each (`npm audit --omit=dev --audit-level=moderate`, so any moderate-or-worse advisory in a shipped dependency fails the build), lints the server, runs backend tests, lints the client, runs client unit tests, builds the client, installs Playwright browsers, and runs E2E tests.
2. **Docker build job**: depends on test. Runs `docker compose build`.
3. **Push**: on `v*` tag push, logs into GHCR and pushes `ghcr.io/fergus/job-tracker:<version>` and `:latest`.

Release process:

```bash
npm run version:patch   # bumps root, client, server package.json
# commit, tag vX.Y.Z, push with --tags
# create GitHub release: gh release create vX.Y.Z --title "vX.Y.Z" --notes "..."
```

### Production deployment

The deployed instance runs from a git checkout on the Docker host and serves the
published image rather than building from source. Nothing deploys it
automatically — there is no deploy job in `build.yml`, so this is a manual pull:

```bash
cd ~/job-tracker
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Everything that differs from a development checkout lives in
`docker-compose.prod.yml`: the restart policy, and the swap from `build: .` to
the published image.

Three things about that file are easy to get wrong.

**It must be passed with `-f`, and it is not called `docker-compose.override.yml`
on purpose.** Compose auto-loads the override filename, so committing it under
that name would make every developer's plain `docker compose up` run the
published image instead of building their working tree. Naming it `.prod.yml`
keeps the default behaviour honest — at the cost of having to remember the flags.

**An explicit `-f` suppresses the automatic override merge.** Once you pass
`-f`, Compose uses exactly the files you named, so any
`docker-compose.override.yml` sitting in the deployment directory is silently
ignored rather than merged. There should not be one there; if one appears,
it is doing nothing.

**`pull` needs the same flags as `up`.** A bare `docker compose pull` reads only
the base file, which says `build: .`, so it reports "No image to be pulled" and
the following `up -d` keeps the old container running. This is how the v0.28.5
deploy first left v0.28.4 in place.

`build: !reset null` is the part that is easy to miss. The base file declares
`build: .`, and an overlay that only adds `image:` leaves **both** keys set —
Compose then rebuilds from source on every `up` and ignores the published image
entirely. `!reset` requires Compose 2.24+.

Never hand-edit `docker-compose.yml` on the host to achieve any of this. Doing
so is what once let the deployment checkout drift 314 commits behind `main`
while carrying uncommitted changes nobody could see: the edits were correct and
necessary, which is exactly why they survived and made `git pull` unsafe.

---

## MCP Server

A Model Context Protocol server runs on port 3001 (configurable via `MCP_PORT`). It exposes tools for LLM clients to work with applications, notes, contacts, attachments, job descriptions, the user profile and document generation. Authentication is via Bearer API key only. The MCP server reuses the same `services/applications.js` business logic as the REST API.

**Transport:** Streamable HTTP, stateless. There are no sessions and no `Mcp-Session-Id` header, and each request gets a new server instance. Both protocol eras are served: MCP 2026-07-28 clients get everything, and 2025-era clients can use every tool except `delete_attachment` (their `GET` returns 405). Skills are promised only to 2026-07-28 clients.

**Paths:** The transport is mounted at `/` on the MCP port — *not* `/mcp`. Locally that means `http://localhost:3001/`. The public `https://<domain>/mcp` URL below is produced by an external reverse proxy that maps the `/mcp` path to this port; that proxy is not part of this repo's `docker-compose.yml`, which only publishes port 3001 as `${MCP_LISTEN_PORT:-3563}`. MCP does not pass through oauth2-proxy — it authenticates via Bearer API key on its own.

**Tools:** `get_today`, `list_applications`, `get_application`, `create_application`, `update_application`, `add_note`, `update_note`, `delete_note`, `list_attachments`, `delete_attachment`, `get_attachment_text`, `upload_attachment`, `get_upload_url`, `get_user_profile`, `get_application_context`, `generate_document`, `extract_job_description`, `fetch_job_description`, `list_contacts`, `get_contact`, `create_contact`, `update_contact`, `delete_contact`, `link_contact`, `unlink_contact`, `add_contact_note`, `update_contact_note`, `delete_contact_note`, `convert_application_to_contact`, `list_connections`, `promote_connection`

**Follow-ups on applications** — `list_applications`, `get_application`, `create_application` and `update_application` all carry `next_action_at`, and returned records include `follow_up_state`. The morning sweep across roles and contacts is one `get_today` call; `follow_up_state: ["overdue", "due"]` filters `list_applications` for roles only. `add_note` also takes `next_action_at` and `next_action`, so logging a chase and re-dating it is one call — the same shape `add_contact_note` has; omit the field to leave the date alone, pass `null` to clear it. The same tools carry `next_action` (what the step is); closing a record through `update_application` clears both halves unless the user has turned that off in Settings. `list_applications` also takes `query`, a partial match on company name or role title (the REST list does not).

**`get_today`** — no arguments; returns `{items}`, the caller's Today queue (open roles, leads and contacts due within seven days) in `services/today.js` order. It never uses the admin all-users view.

**`delete_attachment`** — `application_id`, `attachment_id`; owner only, permanent, audited. The server asks the user to confirm through an MCP elicitation that names the file, and deletes only when the answer returns with the signed request state it was asked under (bound to the user, five-minute lifetime, per-process key, so a restart voids pending prompts). It needs a 2026-07-28 client that can show form prompts; 2025-era requests are refused. The delete itself is `deleteAttachment` in `services/applications.js`, shared with the REST route.

**Skills** — `server/skills/<name>/SKILL.md` (`search`, `notes`, `attachments`, `actions`) are published to every user alike. They load strictly at startup: a malformed skill stops the whole process, web app included, from starting. A test fails if a skill names a tool that does not exist, but not if a tool's behaviour changes, so re-read the skills when changing a tool they describe.

**Correcting and withdrawing notes** — both kinds of note can be fixed or taken back from MCP as well as from the API, so an agent that logged something wrong can clean up after itself without a human opening the browser. `update_note`/`delete_note` take `id` (the application) and `note_id`; `update_contact_note`/`delete_contact_note` take `contact_id` and `note_id`. The two edits do not have the same shape, and the difference will bite an agent that assumes they do: `update_contact_note` is a true patch, where an omitted field stands and at least one of `content`/`occurred_at` must be given, while `update_note` **replaces** the note's content and requires it on every call — `stage` is its only optional field, so re-filing a note under a different stage still means resending its text unchanged. Every delete here is a hide and has no undo, so prefer the update tool when a note is wrong rather than unwanted. A note that is already hidden, or belongs to another user, is a 404 either way: the error never confirms that the note exists.

**`upload_attachment`** — only for when no HTTP upload can run; small files only (<~30KB): parameters `application_id`, `filename`, `file_content` (base64-encoded string). Accepts file bytes directly; works over remote HTTP transport.

**`get_upload_url`** — for any file on disk, whatever its size: parameters `application_id`, `filename`. Returns a one-time pre-signed URL valid for 15 minutes. The client uploads the file directly via `curl -X PUT <url> -F "file=@/path/to/file"`. The attachment is linked to the application on successful upload. Requires `PUBLIC_URL` env var in the app container (see docker-compose.yml).

### Connecting an AI client

Clients must support the MCP Streamable HTTP transport and send:
- `Authorization: Bearer <api_key>` header on every request
- `Accept: application/json, text/event-stream` header

**Claude Code `~/.mcp.json` example:**

```json
{
  "job-tracker": {
    "type": "http",
    "url": "https://your-domain.com/mcp",
    "headers": {
      "Authorization": "Bearer YOUR_API_KEY"
    }
  }
}
```

API keys are generated per-user from the web UI Settings panel. Each key is scoped to the user who created it and is shown only once at creation.

---

## Design Context (for UI changes)

- **Personality**: tactical, forward, sharp.
- **Aesthetic**: bold, editorial, typographically driven. Mission board meets editorial spread.
- **Color carries meaning**: stage colours are a system, not decoration.
- **Both themes first-class**: light and dark modes are fully designed.
- **Anti-patterns**: no gradient text, no glassmorphism, no hero metrics, no generic admin-dashboard look.

See `PRODUCT.md` for the full design brief.

---

## File Naming and Coding Conventions

- **Vue components**: PascalCase (`KanbanBoard.vue`, `ApplicationPanel.vue`).
- **Server files**: camelCase or kebab-case (`auth.js`, `applications.js`).
- **API client**: all HTTP calls are named exports in `client/src/api.js`.
- **No semicolons** are enforced by style in the Vue/client codebase; server code uses standard Node.js style (semicolons present).
- **Error handling**: server uses a `ServiceError` class (`services/applications.js`) for expected validation errors; unexpected errors bubble to the Express error handler.
