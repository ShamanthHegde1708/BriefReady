# BriefReady

**Less guessing. Better beginnings.**

BriefReady turns vague client messages into clear project briefs, actionable deliverables, and
conversations that move projects forward. It never treats an assumption as an agreed requirement.

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4 with CSS-variable design tokens (light + dark, pastel accents)
- React Router
- Express API with a JSON-backed store, scrypt password hashing, and httpOnly cookie sessions
- Transactional email through Resend or authenticated SMTP (Nodemailer)
- The requirement analysis engine runs locally in the browser (`src/engine`), so client messages are
  not sent to a third-party model.

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` starts the API on `http://127.0.0.1:8787` and Vite on `http://127.0.0.1:5173`
(proxying `/api` to the API). Open http://127.0.0.1:5173.

Other scripts:

```bash
npm run dev:web     # Vite only
npm run dev:api     # API only
npm run build       # typecheck + production build
npm start           # API + built SPA from dist on :8787
npm test            # Vitest
```

Data is stored in `server/data/briefready.json` (gitignored). Delete that file to reset local accounts.

## Email configuration

Copy `.env.example` to `.env` and configure **one** provider. The server only reads these; they are
never exposed to the browser.

| Variable | Purpose |
| --- | --- |
| `MAIL_FROM` | Verified sender, e.g. `BriefReady <briefs@yourdomain.com>` (required) |
| `RESEND_API_KEY` | Resend API key (recommended) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | Authenticated SMTP alternative |
| `APP_ORIGIN` | Public origin used in password-reset links |
| `PORT` | API port (default 8787) |

Without `MAIL_FROM` plus a provider, BriefReady shows **“Email service not configured”**, disables
sending, and keeps copy/save-draft available. It never reports a simulated success. Sent mail is
recorded only after the provider accepts it; the signed-in user's email is used as `Reply-To` and the
`From` address is never spoofed.

Password reset requires configured email; otherwise the endpoint returns an explicit configuration
error.

## Authentication and data isolation

- Passwords hashed with scrypt + per-user salt (Node `crypto`), compared in constant time.
- Sessions are random 256-bit tokens stored hashed server-side, delivered in `HttpOnly`, `SameSite=Lax`
  cookies (`Secure` behind HTTPS). Nothing sensitive is kept in localStorage.
- Briefs and emails are filtered by the authenticated user's id on every request. Client-supplied ids
  are never trusted for ownership.
- Mutations check the request origin, bodies are size-limited, and auth/send routes are rate limited.
- Client messages are rendered as text, never as HTML.

## The Corpta wordmark

The BriefReady wordmark is set to load **Corpta** exclusively at `/fonts/Corpta.woff2`. The licensed
font file is not included, so the `@font-face` block in `index.html` ships commented out and the
wordmark falls back to Instrument Serif (the clearly identified temporary fallback). To enable Corpta:
drop the licensed file at `public/fonts/Corpta.woff2` and uncomment that block. The rest of the
interface is unaffected either way, and user typography choices never change the wordmark.

## Appearance

Theme (light / dark / system), interface, heading, and document fonts, font size, density, and seven
pastel accent presets are applied through CSS variables, persisted in localStorage, and pre-applied by
an inline script to prevent theme flashing. The wordmark is exempt from font overrides.

## What is not implemented

- No inbox integration or read/reply tracking; the UI never claims either.
- No email attachment binary — “attach brief” appends the brief text to the message.
- Local JSON storage is appropriate for a single-node deployment; a multi-instance deployment should
  replace `server/db.ts` with a shared database.
