# BriefReady

**Less guessing. Better beginnings.**

BriefReady turns vague client messages into structured project briefs, actionable deliverables, scope-change analyses, and client-ready follow-ups — without treating assumptions as agreed requirements.

**Live App:** https://briefready-web.vercel.app/workspace

---

## Features

- **Local Requirement Analysis (`src/engine`)** — Parses client messages directly in the browser to classify requests, surface ambiguities, detect dependencies, generate clarifying questions, and process client replies without sending client messages to a third-party AI API.
- **Structured Workspace** — Move from raw client input through clarification, brief preparation, proposals, scope changes, version history, and client communication.
- **Drafts & Brief Management** — Save, organize, and track briefs (`draft`, `in_review`, `ready`, `sent`) and email drafts per authenticated user.
- **Client Email Delivery** — Send briefs and follow-up emails through **Resend** or authenticated **SMTP** (Nodemailer), configured either server-wide via `.env` or per-user in **Settings** (with encrypted secret storage).
- **Appearance Studio** — Light, dark, and system themes, typography presets, density controls, and seven pastel accent presets persisted in `localStorage` with flash-free startup.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Backend:** Node.js, Express 5, `tsx`, Nodemailer
- **Storage:** PostgreSQL (`DATABASE_URL`, e.g. Neon free tier) or local JSON store (`server/data/briefready.json` / `$DATA_DIR/briefready.json`)
- **Testing:** Vitest, Testing Library, jsdom

---

## Run Locally

### Option 1 — One-click Windows launcher

Double-click `Start-BriefReady.bat` in the project root. It installs dependencies on first run, starts both the Vite web UI (`http://127.0.0.1:5173`) and the Express API (`http://127.0.0.1:8787`), and opens your browser.

### Option 2 — Terminal

```bash
npm install
npm run dev
```

`npm run dev` starts the API on `http://127.0.0.1:8787` and Vite on `http://127.0.0.1:5173` (proxying `/api` requests to the API).

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server + Express API together |
| `npm run dev:web` | Start Vite dev server only |
| `npm run dev:api` | Start Express API with watch mode (`tsx watch`) |
| `npm run build` | Typecheck (`tsc -b`) and build production SPA to `dist/` |
| `npm start` | Start Express API + serve built SPA from `dist/` |
| `npm test` | Run Vitest suite |

---

## Configuration

Copy `.env.example` to `.env` for local configuration, or set environment variables directly on your host. Secrets are only read by the server and never exposed to the browser.

| Variable | Purpose |
| --- | --- |
| `PORT` | API/server port (default `8787`) |
| `HOST` | Bind host (default `0.0.0.0`) |
| `DATABASE_URL` | Optional PostgreSQL connection string (e.g. Neon). Uses local JSON when unset |
| `DATA_DIR` | Directory for local `briefready.json` and `.master.key` (default `server/data`) |
| `TRUST_PROXY` | Set to `true` behind HTTPS reverse proxies so `Secure` cookies and HSTS work properly |
| `APP_ORIGIN` | Public origin used for origin checks and password-reset links (e.g. `https://your-app.example.com`) |
| `BRIEFREADY_MASTER_KEY` | Secret used to encrypt per-user SMTP/Resend credentials (if unset, a `.master.key` file is generated in `DATA_DIR`) |
| `MAIL_FROM` | Verified sender address, e.g. `BriefReady <briefs@yourdomain.com>` |
| `RESEND_API_KEY` | Resend API key (Option A) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | Authenticated SMTP credentials (Option B) |

Without `MAIL_FROM` and a configured provider (server-wide or in user Settings), BriefReady displays **“Email service not configured”**, disables sending, and keeps copy/save-draft available. It never simulates a successful send, uses the signed-in user's email as `Reply-To`, and never spoofs `From`.

Password reset emails also require configured email delivery.

---

## Production & Free Deployment

BriefReady supports both **Vercel + Neon Postgres** and **Render** out of the box.

### Option A — Vercel + Neon Postgres (Recommended, free & persistent)

1. Create a free PostgreSQL database at [neon.tech](https://neon.tech) and copy its connection string (`DATABASE_URL`).
2. Import this GitHub repository in [vercel.com](https://vercel.com) (`vercel.json` and `api/index.ts` are already configured).
3. Add Environment Variables in Vercel:
   - `DATABASE_URL` = your Neon Postgres connection string
   - `BRIEFREADY_MASTER_KEY` = a random secret string
   - `APP_ORIGIN` = your `https://your-project.vercel.app` URL
   - *(Optional)* `MAIL_FROM` + `RESEND_API_KEY` (or `SMTP_*`) for server-wide email delivery
4. Deploy. BriefReady automatically creates the `briefready_state` table on the first request.

### Option B — Render (Free Web Service via `render.yaml`)

1. In [render.com](https://render.com), choose **New → Blueprint** (or **New → Web Service**) and connect this repository.
2. `render.yaml` configures `npm install --include=dev && npm run build`, `npm start`, `TRUST_PROXY=true`, and generates `BRIEFREADY_MASTER_KEY`.
3. Optionally set `DATABASE_URL` (e.g. a free Neon Postgres URL) so user accounts and briefs persist across free-tier sleep/redeploys. When `DATABASE_URL` is unset, Render uses ephemeral local JSON storage.

### Manual Production Build

```bash
npm install
npm run build
npm start
```

When `dist/` exists (outside Vercel), `server/index.ts` serves both `/api/*` and the built SPA from `$PORT` (default `8787`, bound to `$HOST`, default `0.0.0.0`).

---

## Authentication & Security

- **Passwords:** Hashed with `scrypt` + per-user random salt and compared in constant time.
- **Sessions:** 256-bit random tokens stored SHA-256 hashed server-side and delivered via `HttpOnly`, `SameSite=Lax` cookies (`Secure` when accessed over HTTPS).
- **Data Isolation:** Briefs and emails are filtered by the authenticated user's ID on every request; client-supplied IDs are never trusted for ownership.
- **Hardening:** Strict CSP & security headers, origin checks on mutations, request size limits (`1mb`), per-route rate limiting, and plain-text rendering of client messages.

---

## The Corpta Wordmark

The BriefReady wordmark is configured to load **Corpta** at `/fonts/Corpta.woff2`. The licensed font file is not bundled, so the `@font-face` rule in `index.html` is commented out and falls back to **Instrument Serif**. To enable Corpta, place the licensed file at `public/fonts/Corpta.woff2` and uncomment that block in `index.html`.

---

## Current Scope / Limitations

- No inbox integration or email open/reply tracking.
- No binary email attachments — “attach brief” appends the formatted brief text to the email body.
- Local JSON storage (`server/db.ts`) is designed for single-node deployments.
