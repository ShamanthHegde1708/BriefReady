# Stability & Reliability Audit Report — BriefReady

**Audit Date:** 2026-12-12  
**Baseline:** `origin/main` (`ee98b1f`) + local workspace changes  
**Scope:** TypeScript type safety, code quality, UI animations/transitions, API error handling, schema/data integrity, production build, and live browser desktop & mobile workflows.

---

## 1. Executive Summary

BriefReady compiles cleanly with strict TypeScript (`tsc -b --noEmit`), passes all **14 Vitest test files (53 tests)**, builds cleanly with Vite (`dist/`), and operates with **zero console errors, zero uncaught page errors, and zero HTTP `>= 400` failures** across live desktop (`1440x900`) and mobile (`390x844`) verification.

During this audit, **4 concrete stability defects** were detected and resolved (two related to `TextScramble` scope/freezing/jitter, one `RangeError` crash risk in malformed timeline `.ics` generation, and one dangling foreign ID cleanup issue on brief deletion).

---

## 2. Stability Findings & Fixes Implemented

### STB-01 — `TextScramble` Freezing on Random Characters & Horizontal Width Jitter
- **Severity:** High (User-reported visual defect)
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `src/components/MotionPrimitives.tsx`
- **Root Cause:** When `active` or visibility toggled `false` mid-scramble (or during React effect re-runs/unmounts), the effect cleanup cancelled `requestAnimationFrame` and timers without resetting `frameState`, leaving headings frozen on partial random glyphs. Additionally, mixing punctuation (`#@$%&*+`) and mismatched uppercase/lowercase characters inside proportional display fonts caused per-tick horizontal line-width jitter.
- **Fix Applied:**
  - Reset `frameState` cleanly to `{ prefix: text, frontier: '', tail: '', done: true }` whenever `!active || !inView` or when an interrupted effect cleans up before settling.
  - Replaced mixed symbol pool with case-matched pools (`UPPER_GLYPHS`, `LOWER_GLYPHS`, `DIGIT_GLYPHS`) while preserving punctuation/spaces verbatim (`SCRAMBLE_KEEP_RE`).
  - Refined tick interval (`56ms`), frontier width (`2`), cubic ease-out resolution, and added a guard for `durationMs <= 0`.
- **Verification:** Added an explicit interruption test in `src/components/MotionPrimitives.test.tsx` (`15 passed`), plus live browser scroll/rapid-navigation checks across Landing sections (`[data-scramble-visual]` count verified `0` after settlement).

### STB-02 — `TextScramble` Applied Outside Landing Page Headings
- **Severity:** Medium (Scope / UX stability regression)
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `src/pages/Dashboard.tsx`, `src/pages/Workspace.tsx`, `src/components/workspace/RequestToBriefSequence.tsx`
- **Root Cause:** `TextScramble` was applied to Dashboard greetings/headings, Workspace loading/status labels, and Stage 6/7 labels inside `RequestToBriefSequence`, causing unnecessary decoding motion in daily productivity screens.
- **Fix Applied:** Removed `TextScramble` imports and wrappers from `Dashboard.tsx`, `Workspace.tsx`, and `RequestToBriefSequence.tsx`, keeping `TextScramble` strictly on Landing page headings (`Hero.tsx`, `BeforeAfter.tsx`, `Bento.tsx`, `Closing.tsx`).
- **Verification:** Verified via codebase search (`Select-String TextScramble`) and live browser walkthrough of Landing vs Workspace.

### STB-03 — Malformed Timeline Dates Crashing `.ics` Calendar Exports (`RangeError: Invalid time value`)
- **Severity:** Medium
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/index.ts`, `src/engine/timelineGenerator.ts`
- **Root Cause:** `PATCH /api/timelines/:id` stored arbitrary date strings inside `phases[].targetDate` and `tasks[].dueDate` without date format validation. `buildTimelineIcs()` subsequently passed unvalidated dates into `compactDate` and `addDays`, risking invalid ICS output or `RangeError` HTTP 500 crashes on both `/api/timelines/:id/ics` and `/api/calendar/feed/:tokenFile.ics`.
- **Fix Applied:** Added `normalizeTimelinePhases` validator in `server/index.ts` and `sanitizeIsoDate` / safe numeric bounds inside `src/engine/timelineGenerator.ts`.
- **Verification:** Tested via `server/security.test.ts` (sending `not-a-valid-date` & `2026-99-99` in `PATCH /api/timelines/:id` and verifying `200 OK` valid VCALENDAR export) and `src/engine/timelineGenerator.test.ts`.

### STB-04 — Dangling `briefId` Reference on `courtroomCases` After Deleting a Brief
- **Severity:** Low
- **Status:** **FIXED AND VERIFIED**
- **Affected Files:** `server/index.ts`
- **Root Cause:** `DELETE /api/briefs/:id` set `briefId = null` on related `emails` and `approvals`, deleted related `reminders` and `timelines`, but left `briefId` pointing to the deleted brief ID inside `courtroomCases`.
- **Fix Applied:** Updated `DELETE /api/briefs/:id` (`server/index.ts:1014`) to set `briefId: null` on matching `courtroomCases`, keeping dispute records clean while preserving historical verdicts.
- **Verification:** Server unit/feature integration suite passes cleanly (`npm test`: `52 passed`).

---

## 3. Executed Checks & Regression Results

| Check / Suite | Command / Method | Result | Notes |
|---|---|---|---|
| TypeScript Strict Check | `npx tsc -b --noEmit` | **PASS** | `0` type errors across app & server configs. |
| Full Automated Test Suite | `npm test` (`vitest run`) | **PASS** | **14 test files passed, 54 tests passed** (`5.01s`): includes analyzer, reply processor, dependency/change, Project Passport, BusinessCard, timeline generator, API features, security/ICS/calendar encryption/change-password (`9 tests`), email/SMTP delivery, CinematicLogoIntro, DropdownSelect, EmailComposer, MotionPrimitives (`16 tests` incl. `TextScramble`, `KineticHeading` & Focus/Simple Mode), and App routing/ErrorBoundary (`3 tests`). |
| Production Build | `npm run build` (`tsc -b && vite build`) | **PASS** | `1763` modules built into `dist/` in `3.87s`. Note: `dist/assets/index-CQ2tyqek.js` (`850.58 kB`) triggers Vite's >500 kB chunk-size notice. |
| Production Server Startup | `npx tsx server/index.ts` (listening on `0.0.0.0:8787`) | **PASS** | Started cleanly serving `dist/` SPA and `/api/*`; stopped cleanly after browser verification. |
| Desktop Browser E2E (`1440x900`) | Real headless browser on `http://127.0.0.1:8787` | **PASS** | Verified intro reveal, Hero & landing `TextScramble` settlement (`[data-scramble-visual]` = `0`), rapid scroll stability, light/dark toggle, Workspace analysis -> Clarify -> Prepare -> Communicate workflow, and `/this-route-does-not-exist` themed 404 ErrorPage. Zero console/page/HTTP errors. |
| Mobile Browser E2E (`390x844`) | Real headless browser at `390x844` | **PASS** | Verified Landing + mobile nav drawer + Workspace full 4-step workflow with sample brief; `body`/`main`/`header` width `380px <= 390px` (zero horizontal overflow). |

---

## 4. Remaining Stability Notes / Architectural Warnings

- **In-memory rate-limit & send lock storage (`WARNING`):** `rateLimit()` (`server/security.ts`) and `inFlightSends` (`server/index.ts`) are process-local in-memory structures. On horizontally scaled or serverless deployments (e.g., Vercel Functions), limits apply per warm instance rather than globally.
- **Local JSON persistence concurrency (`WARNING`):** When `DATABASE_URL` is unset, `briefready.json` handles persistence via synchronous atomic temp-file writes (`persistJson` in `server/db.ts`), suited for single-node/dev usage; Postgres (`DATABASE_URL` with `FOR UPDATE` row locking) should be used for multi-instance production.
- **Live external AI API / Postgres / Google OAuth (`NOT TESTED` locally):** `server/courtroom.ts` external OpenAI/Gemini/Anthropic calls and live `DATABASE_URL` Postgres pooling were not exercised against live external credentials during this offline audit; deterministic courtroom `evidence-engine` and local JSON DB mode are fully verified.
