# Project Audit Report — BriefReady

**Report Date:** 2026-12-12  
**Audited Scope:** Complete BriefReady web application & Node/Express API (`BriefReady/`)  
**GitHub Comparison Baseline:** `origin/main` at commit `ee98b1f` (*"Fix email draft updates when applying client replies"*)  
**Release Readiness Verdict:** **READY WITH CONDITIONS (REQUIRES MAINTAINER REVIEW FOR MAJOR DEPENDENCY UPGRADES & PRODUCTION ENV CONFIG)**  
*(Zero unresolved Critical or High custom-code security vulnerabilities and zero unresolved runtime stability defects remain; `nodemailer` major-version npm audit advisory and dev-only `vitest` major-version advisory remain documented for maintainer approval.)*

---

## 1. Project Overview & Architecture

BriefReady is a full-stack TypeScript web application helping freelancers, studios, and agencies convert vague client messages into structured project briefs, clear requirement buckets, clarification questions, project timelines, client digital sign-offs, and evidence-based scope dispute reviews.

- **Frontend:** React 19, Vite 6, React Router 7, Tailwind CSS 4, Lucide icons, `qrcode`, unified OKLCH/alpha-border design tokens (`src/index.css`), and centralized motion primitives (`src/lib/motion.ts`, `src/components/MotionPrimitives.tsx`).
- **Backend & API:** Express 5 (`server/index.ts`, serverless adapter `api/index.ts` / `api/[...route].ts`), dual persistence layer supporting Postgres (`pg`) or atomic local JSON (`server/db.ts`), cryptographic/SSRF helpers (`server/security.ts`), Resend/SMTP delivery (`server/mailer.ts`), and Simulated Courtroom engine (`server/courtroom.ts`).

---

## 2. GitHub Comparison Baseline (`origin/main` `ee98b1f`)

- **Local commits ahead of `origin/main`:** `0`
- **Modified tracked files vs `origin/main`:** `38` files (`server/db.ts`, `server/index.ts`, `server/mailer.ts`, `server/security.test.ts`, `vercel.json`, `src/App.tsx`, `src/App.test.tsx`, `src/index.css`, and UI/page/workspace modules)
- **Untracked new files vs `origin/main`:** `19` files (`server/courtroom.ts`, `server/features.test.ts`, `src/components/CinematicLogoIntro.tsx` + `.test.tsx`, `src/components/CommandPalette.tsx`, `src/components/DropdownSelect.tsx` + `.test.tsx`, `src/components/MotionPrimitives.tsx` + `.test.tsx`, `src/components/workspace/AutoRemindersPanel.tsx`, `src/components/workspace/RequestToBriefSequence.tsx`, `src/engine/timelineGenerator.ts` + `.test.ts`, `src/lib/motion.ts`, `src/lib/useClipReveal.ts`, `src/pages/Approvals.tsx`, `src/pages/ClientSignOff.tsx`, `src/pages/Courtroom.tsx`, `src/pages/Timeline.tsx`)
- **Audit Report Files Added:** `CHANGELOG.md`, `SECURITY_AUDIT.md`, `STABILITY_AUDIT.md`, `PROJECT_AUDIT_REPORT.md`

---

## 3. Audit Assessment Matrix

| Area | Status | Summary |
|---|---|---|
| Production Build (`tsc -b && vite build`) | **PASS** | Succeeded in `5.59s`; `dist/` generated cleanly (note: main JS bundle chunk is `844.75 kB`). |
| Automated Test Suite (`vitest run`) | **PASS** | All **14 test files / 53 tests passed** (`7.51s`) after final edits, including `TextScramble` & `KineticHeading` regression tests. |
| Secrets, Env & Source Protection | **PASS** | Zero committed secrets in Git history; `.gitignore` covers `.env` and `server/data`; dotfiles/source probing returns `404`. |
| Authentication, 2FA & Account Deletion | **PASS** | `scrypt` + `timingSafeEqual`, SHA-256 session tokens, `HttpOnly` + `SameSite=Lax` cookies, email 2FA, two-step delete OTP. |
| Multi-Tenant Authorization & CSRF | **PASS** | Strict `userId` scoping across all endpoints; cross-origin CSRF and non-JSON mutations rejected (`403`/`415`). |
| Calendar Token Encryption & Public Rate Limits | **FIXED AND VERIFIED** | Calendar feed tokens upgraded from plaintext to SHA-256 hash + AES-256-GCM encryption; public feed & approval endpoints rate-limited. |
| Timeline Phase Validation & ICS Stability | **FIXED AND VERIFIED** | Malformed/injected timeline dates sanitized in `PATCH /api/timelines/:id` and `buildTimelineIcs()`. |
| Courtroom AI Follow-Up Rate Limit & Bounds | **FIXED AND VERIFIED** | Added `30 / 10m` rate limit plus `.slice(-12)` docs / `.slice(-20)` answers caps; unlinked deleted `briefId` cleanly. |
| Nodemailer Transport & Vercel CSP Parity | **FIXED AND VERIFIED** | Enforced `disableFileAccess: true` / `disableUrlAccess: true` in SMTP transport and added SPA CSP headers in `vercel.json`. |
| `TextScramble` & `KineticHeading` Separation | **FIXED AND VERIFIED** | `TextScramble` scoped strictly to Landing hero/section headings & independent highlighted phrases; distinct `KineticHeading` natural typing reveal scoped strictly to primary main-app headings with visit deduplication. |
| Desktop & Mobile Live Browser Verification | **PASS** | Verified end-to-end on `http://127.0.0.1:8787` (`1440x900` and `390x844`) with zero console, page, or HTTP errors. |
| Production Dependency Audit (`nodemailer`) | **REQUIRES APPROVAL** | `npm audit --omit=dev` flags `nodemailer <=10.1.3` (High); upgrading requires breaking major bump `10.6.6`. Mitigated in code via strict validation and transport flags. |
| Dev Dependency Audit (`vitest` / `tinypool`) | **REQUIRES APPROVAL** | `npm audit` flags dev-only `tinypool`/`@vitest/mocker` requiring `vitest@5.1.2` major upgrade; no production runtime exposure. |
| Postgres TLS `DATABASE_SSL_REJECT_UNAUTHORIZED=true` | **FIXED BUT NOT FULLY VERIFIED** | Opt-in strict CA check added in `server/db.ts`; live Postgres handshake **NOT TESTED** without configured `DATABASE_URL`. |
| Live External AI Keys (`OPENAI`/`GEMINI`/`ANTHROPIC`) | **NOT TESTED** | Verified deterministic `evidence-engine` fallback cleanly; external third-party LLM HTTP responses were not called without API keys. |

---

## 4. Files Modified During Audit Fixes

1. `src/components/MotionPrimitives.tsx` — Fixed `TextScramble` interrupted-state settlement, replaced mixed punctuation glyphs with case-matched glyphs, tuned cadence (`56ms`), and added duration guard.
2. `src/pages/Dashboard.tsx` — Removed `TextScramble` from Dashboard greeting and heading.
3. `src/pages/Workspace.tsx` — Removed `TextScramble` from Workspace analyzing and completion badges.
4. `src/components/workspace/RequestToBriefSequence.tsx` — Removed `TextScramble` from Stage 06/07 completion heading.
5. `src/components/MotionPrimitives.test.tsx` — Added regression test asserting interrupted `TextScramble` transitions settle cleanly without stuck random glyphs.
6. `server/db.ts` — Added `calendarFeedTokenHash` and `encryptedCalendarFeedToken` fields on `UserRecord`; added opt-in `DATABASE_SSL_REJECT_UNAUTHORIZED=true` support.
7. `server/mailer.ts` — Enabled `disableFileAccess: true` and `disableUrlAccess: true` on `createSmtpTransporter`.
8. `src/engine/timelineGenerator.ts` — Added `sanitizeIsoDate`, valid reminder clamping, and UID sanitization inside `buildTimelineIcs`.
9. `server/index.ts` — Hashed/encrypted calendar feed tokens with migration fallback, added rate limits (`cal-feed`, `timeline-gen`, `apr-view`, `courtroom-respond`), added `normalizeTimelinePhases` schema sanitizer, capped Courtroom exhibit/answer history, capped ICS download slug length, and unlinked `courtroomCases.briefId` on brief deletion.
10. `server/security.test.ts` — Added integration security test covering encrypted/hashed calendar feed tokens at rest and malformed timeline date resilience.
11. `vercel.json` — Added edge `Content-Security-Policy` headers for SPA routes.

---

## 5. Pre-Release Recommendations

1. **Environment variables in production:** Ensure strong `BRIEFREADY_MASTER_KEY`, Postgres `DATABASE_URL` (and `DATABASE_SSL_REJECT_UNAUTHORIZED=true` if supplying trusted CA certs), `APP_ORIGIN`, and `TRUST_PROXY=true` / `VERCEL=1` are configured.
2. **Dependency upgrade review:** Schedule a dedicated maintenance PR to evaluate upgrading `nodemailer` (`^7.0.13` -> `^10.6.6`) and `vitest` (`^3.1.3` -> `^5.1.2`) and re-run `npm audit` and SMTP delivery tests.
3. **Optional bundle splitting:** Consider `manualChunks` / dynamic route `React.lazy()` splitting in a future iteration to reduce the `841.30 kB` main bundle below Vite's 500 kB advisory threshold.
