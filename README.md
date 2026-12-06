# BriefReady

**Less guessing. Better beginnings.**

BriefReady turns vague client messages into structured project briefs, actionable deliverables, scope-change analyses, and client-ready follow-ups — without treating assumptions as agreed requirements.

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
- **Storage:** JSON-backed single-node store (`server/data/briefready.json` or `$DATA_DIR/briefready.json`)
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
| `DATA_DIR` | Directory for `briefready.json` and `.master.key` (default `server/data`) |
| `TRUST_PROXY` | Set to `true` behind HTTPS reverse proxies so `Secure` cookies and HSTS work properly |
| `APP_ORIGIN` | Public origin used for origin checks and password-reset links (e.g. `https://your-app.example.com`) |
| `BRIEFREADY_MASTER_KEY` | Secret used to encrypt per-user SMTP/Resend credentials (if unset, a `.master.key` file is generated in `DATA_DIR`) |
| `MAIL_FROM` | Verified sender address, e.g. `BriefReady <briefs@yourdomain.com>` |
| `RESEND_API_KEY` | Resend API key (Option A) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | Authenticated SMTP credentials (Option B) |

Without `MAIL_FROM` and a configured provider (server-wide or in user Settings), BriefReady displays **“Email service not configured”**, disables sending, and keeps copy/save-draft available. It never simulates a successful send, uses the signed-in user's email as `Reply-To`, and never spoofs `From`.

Password reset emails also require configured email delivery.

---

## Production & Deployment

BriefReady runs as a single Node.js process in production:

```bash
npm install
npm run build
npm start
```

When `dist/` exists, `server/index.ts` serves both the `/api/*` endpoints and the built SPA from the same port (`$PORT`, default `8787`, bound to `$HOST`, default `0.0.0.0`).

> **Storage note:** Data is stored in `$DATA_DIR/briefready.json` (`server/data/briefready.json` by default, gitignored). For cloud deployments, either mount a persistent disk at `DATA_DIR` and set `TRUST_PROXY=true`, `APP_ORIGIN`, and `BRIEFREADY_MASTER_KEY`, or replace `server/db.ts` with a shared database for multi-instance / ephemeral-disk hosts.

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
