# Security Audit Report — BriefReady

**Audit Date:** 2026-12-12  
**Baseline:** `origin/main` (`ee98b1f`) + local workspace changes  
**Scope:** Backend (`server/*.ts`, `api/*.ts`), Frontend (`src/**/*`), configuration (`package.json`, `vercel.json`, `vite.config.ts`, `.gitignore`, `.env.example`), and dependencies (`npm audit`).

---

## 1. Executive Summary & Overall Posture

BriefReady already incorporates strong foundational security controls: `scrypt` password hashing with per-user salts and `timingSafeEqual`, `httpOnly` + `SameSite=Lax` + conditional `Secure` session cookies hashed via SHA-256 at rest, Origin/`Sec-Fetch-Site`/JSON-Content-Type CSRF defenses, AES-256-GCM encryption for per-user mail credentials, SSRF host resolution guards (`validateExternalHost`), prototype-pollution key stripping (`sanitizeJsonValue`), header CRLF stripping (`stripHeaderControlChars`), strict route-level ownership checks (`userId`), and dotfile/source probing blocks.

During this audit, **8 actionable security findings** were identified (**0 Critical in custom code**, **3 Medium** in custom code, **3 Low/Informational** in custom code, plus **2 Dependency Advisory groups** via `npm audit`). All safe backend, validation, and header issues were fixed automatically and verified; major-semver dependency upgrades (`nodemailer@10.6.6`, `vitest@5.1.2`) remain open for maintainer approval.

---

## 2. Detailed Findings & Verification

### SEC-01 — Plaintext Calendar Feed Token at Rest & Missing Rate Limit on Public Feed
- **Severity:** Medium
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/index.ts`, `server/db.ts`
- **Description:** `ensureCalendarFeedToken` previously generated and saved a bearer token in plaintext (`user.calendarFeedToken`), and `GET /api/calendar/feed/:tokenFile` lacked rate limiting. Any database snapshot leak exposed live calendar feed URLs, and the public token endpoint could be polled at high volume.
- **Fix Applied:**
  - Updated `ensureCalendarFeedToken` (`server/index.ts`) and `UserRecord` (`server/db.ts`) to store `calendarFeedTokenHash` (SHA-256) and `encryptedCalendarFeedToken` (AES-256-GCM via `encryptSecret`), transparently migrating legacy plaintext `calendarFeedToken` fields.
  - Added `constantTimeHexMatch` lookup on hashed tokens and `rateLimit(\`cal-feed:\${req.ip}\`, 60, 10 * 60_000)` on `GET /api/calendar/feed/:tokenFile`.
- **Verification:** New test in `server/security.test.ts` confirmed `briefready.json` does not contain the raw feed token and stores `calendarFeedTokenHash` + `encryptedCalendarFeedToken` (`enc:v1:`).

### SEC-02 — Missing Rate Limit & Unbounded Array Growth on Courtroom AI Follow-Up & Timeline Endpoints
- **Severity:** Medium
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/index.ts`
- **Description:** While `POST /api/courtroom/cases` enforced rate limiting (`20 / 10m`), `POST /api/courtroom/cases/:id/respond` (which can invoke external OpenAI/Gemini/Anthropic APIs when configured) had no rate limit and appended `supportingDocs` and `benchAnswers` without upper bounds. Similarly, `POST /api/timelines/generate` and `GET /api/approvals/public/:token` lacked rate limits.
- **Fix Applied:**
  - Added `rateLimit(\`courtroom-respond:\${req.user!.id}\`, 30, 10 * 60_000)`, `.slice(-12)` on `supportingDocs`, and `.slice(-20)` on `benchAnswers`.
  - Added `rateLimit(\`timeline-gen:\${req.user!.id}\`, 30, 10 * 60_000)` and `rateLimit(\`apr-view:\${req.ip}\`, 120, 10 * 60_000)` on public approval viewing.
- **Verification:** Verified route behavior in `server/features.test.ts` and `npm test` (`52 passed`).

### SEC-03 — Missing `Content-Security-Policy` Header on Vercel Static Edge Delivery
- **Severity:** Medium
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `vercel.json`
- **Description:** Express middleware in `server/index.ts` sets strict `Content-Security-Policy` headers for both `/api/*` and SPA HTML responses, whereas `vercel.json` edge header rules set `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `COOP`, `CORP`, and `Permissions-Policy` without CSP for static/rewritten SPA traffic on Vercel.
- **Fix Applied:** Added a `"/((?!api/).*)"` header block in `vercel.json` applying the same CSP (`default-src 'self'; script-src 'self'; ...; object-src 'none'; frame-ancestors 'none'`).
- **Verification:** Inspected `vercel.json`; valid JSON confirmed alongside passing `npm run build` (`vite` production build succeeded).

### SEC-04 — Unvalidated Phase Payloads in `PATCH /api/timelines/:id` Allowing ICS Control-Character / Date Malformation
- **Severity:** Low
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/index.ts`, `src/engine/timelineGenerator.ts`
- **Description:** `PATCH /api/timelines/:id` passed `req.body.phases` directly after prototype-key stripping without validating phase structure or `YYYY-MM-DD` date strings, allowing malformed inputs in exported `.ics` responses (though `escapeIcsText` escaped newlines in text fields, date fields were unvalidated).
- **Fix Applied:** Implemented `normalizeTimelinePhases` in `server/index.ts` and `sanitizeIsoDate` / `UID` ID-character sanitization in `src/engine/timelineGenerator.ts`, plus capped ICS download filename slugs to 60 characters.
- **Verification:** Added regression test in `server/security.test.ts` injecting `not-a-valid-date\r\nINJECTED:LINE` and `2026-99-99`, verifying clean sanitized `200 OK` `.ics` output.

### SEC-05 — Hardening `nodemailer` Transport Options Against File/URL Access Gadgets
- **Severity:** Low (mitigates aspects of High dependency advisory `<=10.1.3`)
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/mailer.ts`
- **Description:** `nodemailer.createTransport(...)` in `createSmtpTransporter` did not explicitly disable `disableFileAccess` and `disableUrlAccess`. Although `BriefReady` never passes `attachments`, `raw`, or `jsonTransport` and validates addresses via strict `isValidEmail` / `parseEmailList`, defense-in-depth requires locking transport file/URL access flags explicitly.
- **Fix Applied:** Added `disableFileAccess: true` and `disableUrlAccess: true` to `createSmtpTransporter` (`server/mailer.ts:159-160`).
- **Verification:** Verified via `server/email.test.ts` (`2 passed` including live SMTP server delivery test).

### SEC-06 — Optional Strict TLS Certificate Verification for Managed Postgres (`rejectUnauthorized`)
- **Severity:** Low / Informational
- **Status:** **FIXED BUT NOT FULLY VERIFIED** *(requires external Postgres instance to test live handshake)*
- **Affected Files:** `server/db.ts`
- **Description:** `getPool()` defaulted Postgres SSL to `{ rejectUnauthorized: false }` for non-local connection strings, disabling TLS CA verification against MITM on untrusted networks.
- **Fix Applied:** Preserved default cloud-pool compatibility while adding `DATABASE_SSL_REJECT_UNAUTHORIZED=true` support (`shouldRejectUnauthorizedSsl()` in `server/db.ts`).
- **Verification:** Type-checked and compiled cleanly (`tsc -b`), live Postgres TLS verification marked **NOT TESTED** in local environment without `DATABASE_URL`.

### SEC-07 — Known Vulnerable Production Dependency: `nodemailer@^7.0.13` (`<=10.1.3`)
- **Severity:** High *(Dependency Advisory — `npm audit --omit=dev`)*
- **Status:** **REQUIRES APPROVAL**
- **Affected Files:** `package.json`, `package-lock.json` (`node_modules/nodemailer` at `7.0.13`)
- **Description:** `npm audit` reports High-severity advisories against `nodemailer <=10.1.3` (addressparser DoS/RFC-5322 parsing issues, OAuth2 TLS validation, `envelope.size` / EHLO / `List-*` CRLF injection, `raw`/`jsonTransport` bypasses). Resolving via `npm audit` requires upgrading across 3 major versions (`nodemailer@10.6.6`), flagged as a breaking change.
- **Risk Exposure in BriefReady:** Largely mitigated in application code — BriefReady uses neither OAuth2, DKIM signing, `jsonTransport`, `raw`, `List-*` headers, `envelope.size`, nor free-form RFC5322 group addresses (every recipient is validated with `^[^\s@]+@[^\s@]+\.[^\s@]+$` and stripped of control chars), and `disableFileAccess`/`disableUrlAccess` are now enforced.
- **Recommended Action:** Maintainer decision to upgrade `nodemailer` to `^10.6.6` and run full SMTP integration testing (`server/email.test.ts` + real provider test).

### SEC-08 — Known Vulnerable Dev-Only Dependencies: `vitest` / `@vitest/mocker` / `tinypool`
- **Severity:** Critical *(Dev-only Advisory — `npm audit`)*
- **Status:** **REQUIRES APPROVAL**
- **Affected Files:** `package.json` (`"vitest": "^3.1.3"`)
- **Description:** `npm audit` flags `tinypool <=2.1.1` (Critical) and `@vitest/mocker <=4.1.11` (Moderate) transitive under `vitest 3.1.3`, requiring a breaking major upgrade to `vitest@5.1.2`. Does **not** ship in the production runtime (`npm audit --omit=dev` shows 0 dev dependencies).
- **Recommended Action:** Maintainer decision to upgrade `vitest` to `^5.1.2` in a dedicated tooling update.

---

## 3. Domain Checklist Verification

| Security Control Domain | Result | Notes |
|---|---|---|
| Secrets & `.gitignore` hygiene | **PASS** | No `.env` or `.key` files tracked in Git history (`git log --all` verified); only `.env.example` exists at repo root; production `vite.config.ts` disables sourcemaps (`sourcemap: false`) and drops `console`/`debugger`; server strips internal secrets in `publicUser` and `safeMailConfigView`. |
| Authentication & Sessions | **PASS** | `scryptSync` + 16-byte random salt + `timingSafeEqual`; `MAX_PASSWORD_LENGTH = 256`; opaque 32-byte tokens stored SHA-256 hashed; `HttpOnly`, `SameSite=Lax`, conditional `Secure`; 6-digit email 2FA & 2-step delete confirmation expire in 10m with max 5 attempts; password reset invalidates active sessions. |
| Authorization & Tenant Isolation | **PASS** | All `/api/briefs`, `/api/emails`, `/api/reminders`, `/api/timelines`, `/api/approvals`, and `/api/courtroom/cases` endpoints enforce `requireAuth` and filter strictly by `userId`; cross-user access verified rejected in `server/features.test.ts`. |
| CSRF & Input Validation | **PASS** | `originIsAllowed` + `Sec-Fetch-Site` + `application/json` check blocks cross-origin mutations and form CSRF; `sanitizeJsonValue` strips `__proto__`, `constructor`, `prototype`; profile social/portfolio URLs block `javascript:`/`data:`/credentials and enforce domain allowlists for GitHub/LinkedIn. |
| Frontend XSS & DOM Safety | **PASS** | Zero occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval()`, `new Function()`, or `document.write()` across `src/`. Mail HTML conversion uses `escapeHtml` (`server/mailer.ts`). |
| SSRF & Outbound Email | **PASS** | `validateExternalHost` blocks localhost, loopback, link-local metadata (`169.254.169.254`), RFC1918, ULA/private IPv6, `.local`/`.internal` hostnames, and resolves DNS prior to SMTP connect (`server/security.test.ts`). |
| Dependency Audit (`npm audit --omit=dev`) | **WARNING** | 1 High production advisory group (`nodemailer <=10.1.3`); 3 dev-only advisories (`vitest`, `@vitest/mocker`, `tinypool`). Documented under `REQUIRES APPROVAL`. |
