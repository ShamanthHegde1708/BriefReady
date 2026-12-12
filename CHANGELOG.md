# Changelog

All notable changes in BriefReady compared against the latest pushed remote commit on `origin/main` (`ee98b1f` — *"Fix email draft updates when applying client replies"*).

> **Repository Baseline Note:**
> - **Already in latest GitHub push (`origin/main`, `ee98b1f`):** Core request analyzer, client reply processor, dependency visualizer, Project Passport v1, workspace personalities, custom cursors, profile business card + QR/PDF export, optional 2FA, two-step account deletion, and Error/404 pages.
> - **Local unpushed commits:** None (`0` commits ahead of `origin/main`).
> - **Uncommitted local changes vs `origin/main`:** `44` modified files and `19` new implementation/test files (plus `4` root audit/changelog reports) implementing Auto-Reminders, Timeline & Google Calendar sync, Digital Sign-off portal, Simulated Courtroom dispute resolution, Command Palette (`Ctrl+K`), Alpha Borders & OKLCH gradient upgrades, the Premium Motion System, Change Password, Focus / Simple Mode, and Sign-In / API proxy resilience.
> - **Changes introduced during audit & post-audit updates:** Scoped and stabilized `TextScramble` on landing headings, added `KineticHeading` natural typing headings in the main app, fixed API proxy & loopback sign-in resilience, added authenticated password changing (`POST /api/auth/change-password`), added Focus / Simple Mode in Settings, tuned GPU-composited smoothness transitions, hardened backend tokens/rate-limits/validation, sanitized calendar/ICS date generation, hardened Nodemailer SMTP transport options, and added Vercel edge CSP parity.

---

## 1. New Features Added

### Automatic Client Reminders *(Uncommitted vs `origin/main`)*
- **What changed:** Added automated reminder tracking and sweep delivery for pending digital approvals, unanswered clarification questions, and overdue client feedback.
- **Relevant files:** `src/components/workspace/AutoRemindersPanel.tsx`, `server/index.ts`, `server/db.ts`, `src/pages/ClientConnect.tsx`, `src/lib/records.ts`.
- **User-facing impact:** Freelancers and agencies can monitor overdue items, configure reminder cadence (1–30 days), toggle per-category reminders, snooze/dismiss items, or trigger manual/batch sweeps directly from Client Connect.

### Project Timeline & Calendar Integration *(Uncommitted vs `origin/main`)*
- **What changed:** Built a 4-phase project schedule generator (`Kickoff & Client Handoff`, `Foundation & Core Deliverables`, `Features & Integrations`, `Review, QA & Launch`) from approved briefs and deliverables, alongside `.ics` downloads, direct Google Calendar event template links, and tokenized live calendar feed URLs (`/api/calendar/feed/:tokenFile.ics`).
- **Relevant files:** `src/engine/timelineGenerator.ts`, `src/engine/timelineGenerator.test.ts`, `src/pages/Timeline.tsx`, `server/index.ts`, `server/db.ts`.
- **User-facing impact:** Users can convert briefs into editable milestones and tasks and keep external calendars synchronized.

### Digital Sign-Off & Agreement Portal *(Uncommitted vs `origin/main`)*
- **What changed:** Added versioned sign-off snapshots with SHA-256 integrity hashes (`snapshotHash`), chronological audit event logs (`created`, `shared`, `approved`, `changes_requested`), and an unauthenticated shareable client approval portal (`/approve/:token`).
- **Relevant files:** `src/pages/Approvals.tsx`, `src/pages/ClientSignOff.tsx`, `server/index.ts`, `server/db.ts`.
- **User-facing impact:** Clients can formally approve briefs, quotations, or scope changes (or request changes with notes) with recorded timestamps and immutable snapshot digests.

### Simulated Courtroom — Project Dispute Resolution *(Uncommitted vs `origin/main`)*
- **What changed:** Implemented a 7-stage interactive courtroom workflow examining original client requests, confirmed scope, unclear/missing requirements, clarification emails, signed approvals, and user-submitted supporting exhibits across three roles (**Client's Lawyer**, **Developer's Lawyer**, **Neutral Judge**). Uses backend AI providers (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`) when configured or falls back to a deterministic evidence-trace engine (`evidence-engine`).
- **Relevant files:** `server/courtroom.ts`, `src/pages/Courtroom.tsx`, `server/index.ts`, `server/db.ts`, `server/features.test.ts`.
- **User-facing impact:** Teams can objectively trace whether a disputed deliverable was explicitly promised, implied, unconfirmed, or added via later scope change.

### Command Palette (`Ctrl+K` / `Cmd+K`) *(Uncommitted vs `origin/main`)*
- **What changed:** Added keyboard-accessible global quick navigation and action launcher across workspace routes and theme/appearance actions.
- **Relevant files:** `src/components/CommandPalette.tsx`, `src/components/AppShell.tsx`.
- **User-facing impact:** Faster keyboard navigation across briefs, client tools, timelines, sign-offs, and courtroom cases.

### Premium UI Motion & Landing Reveal Systems *(Uncommitted vs `origin/main`, refined during audit)*
- **What changed:** Implemented session-once `CinematicLogoIntro`, scroll-driven parallax & `useClipReveal` clip-path reveals, `RequestToBriefSequence` (7-stage SVG path & document assembly), `SmartTextExtraction`, `LiveDocumentTyping`, `TextMaskImageReveal`, `TextScramble`, `StaggerText`, `AccordionMorph`, `AnimatedCheck`, `AnimatedTabBar`, `MorphIcon`, `DropdownSelect`, and unified motion primitives (`Press Shrink`, `Never Pop`, `Trigger Origin`, `Exit Faster`, `Shake on Error`, `Rolling Numbers`, `Skeleton Loading`, `Be Optimistic`).
- **Relevant files:** `src/components/CinematicLogoIntro.tsx`, `src/components/MotionPrimitives.tsx`, `src/components/DropdownSelect.tsx`, `src/components/workspace/RequestToBriefSequence.tsx`, `src/lib/motion.ts`, `src/lib/useClipReveal.ts`, `src/index.css`.
- **User-facing impact:** Replaces static pop-ins with cohesive, reduced-motion-aware transitions that illustrate how unstructured client messages transform into structured briefs.

### Account Password Change *(Added locally vs `origin/main`)*
- **What changed:** Added an authenticated password-change endpoint (`POST /api/auth/change-password`) with current-password `scrypt` verification, new-password validation (8–256 chars, must differ from current password), and revocation of other open sessions while keeping the active session signed in, alongside an interactive Change Password form inside **Profile → Account & security**.
- **Relevant files:** `server/index.ts`, `src/lib/auth.tsx`, `src/pages/Profile.tsx`, `server/security.test.ts`.
- **User-facing impact:** Users can update their password securely from their Profile without needing to use forgot-password email recovery.

### Focus / Simple Mode *(Added locally vs `origin/main`)*
- **What changed:** Added a persistent `focusMode` workspace preference surfaced both in **Settings** (`Quick theme` column), **Appearance Studio**, and directly inside the top toolbars, sidebar footer, and mobile drawers via a blinking-eye `<FocusModeToggle />` icon button (`src/components/FocusModeToggle.tsx`), restored prior to first paint in `public/theme-init.js`. Clicking the Eye icon triggers a smooth `280ms` eyelid blink (`@keyframes focusEyeBlink`) while toggling `html[data-focus-mode="true"]` to crisp flat panels without ambient glows, cursor trails, staggers, or decorative motion.
- **Relevant files:** `src/components/FocusModeToggle.tsx`, `src/components/AppShell.tsx`, `src/components/Navbar.tsx`, `src/lib/appearance.tsx`, `public/theme-init.js`, `src/lib/motion.ts`, `src/pages/Settings.tsx`, `src/components/AppearanceStudio.tsx`, `src/components/CustomCursor.tsx`, `src/components/CinematicLogoIntro.tsx`, `src/components/MotionPrimitives.tsx`, `src/components/workspace/PrepareView.tsx`, `src/index.css`.
- **User-facing impact:** One-click switch from any toolbar, mobile menu, or Settings page for users who prefer a calm, distraction-free minimalist layout with fewer transitions.

---

## 2. UI/UX Improvements

- **Alpha Borders & OKLCH Gradients *(Uncommitted vs `origin/main`)*:** Replaced harsh solid borders with translucent alpha borders and transitioned primary buttons, badges, ambient surfaces, and card accents to `oklch` / `in oklch` gradient interpolation across light and dark modes (`src/index.css`, landing components, cards).
- **Navigation Layout & Workspace Customizer Consolidation *(Uncommitted vs `origin/main`)*:** Moved toolbar navigation flexibly between top bar and sidebar modes with reduced clutter, separated brand logo placement to the left and icon-only customization / quick-create actions to the right, and consolidated personality & cursor controls (`src/components/AppShell.tsx`, `src/components/Navbar.tsx`, `src/components/AppearanceStudio.tsx`, `src/components/CursorCustomizer.tsx`).
- **Improved Custom Dropdowns & Unified Delete Confirmations *(Uncommitted & local UI polish vs `origin/main`)*:** Introduced `DropdownSelect` (`src/components/DropdownSelect.tsx`) with trigger-origin scaling and clean keyboard accessibility; extracted `<ConfirmDeleteModal>` (`src/components/ConfirmDeleteModal.tsx`, re-exported from `src/components/ui.tsx`) and replaced all remaining native `window.confirm(...)` dialogs and unprompted destructive actions across `Briefs.tsx`, `Approvals.tsx`, `ClientConnect.tsx`, `Courtroom.tsx`, `Timeline.tsx` (schedule & task deletion), `AppearanceStudio.tsx` (custom personality deletion), `EmailDeliverySetup.tsx` (disconnect saved email settings), `AutoRemindersPanel.tsx` (dismiss reminder), `Workspace.tsx` (clear draft), `ClarifyView.tsx` (remove confirmed/unclear/missing requirement), and `PrepareView.tsx` (delete section/point/deliverable).
- **Communicate Right-Column Guardrail Placement *(Local UI polish)*:** Moved the **"What the email will never do"** card into the right `<aside>` column directly below the **"Draft Email to Client"** (Client Connect) card and above **"Plain-text draft"** in `src/components/workspace/CommunicateView.tsx` so Step 4 visually balances cleanly while keeping the guardrail summary beside the email workflow.
- **Landing-Only Text Scramble Refinement *(Audit & post-audit refinement)*:** Refined `TextScramble` strictly on Landing hero and major section headings plus independent staggered highlighted phrases (`Hero.tsx`, `BeforeAfter.tsx`, `Bento.tsx`, `Closing.tsx`), removed `TextScramble` from minor Bento cards and internal Workspace/Dashboard views, switched to deterministic width-bucketed partial scramble (`UPPER`/`LOWER`/`DIGIT` pools) with direct RAF text updates (zero mid-animation React re-renders), and guaranteed immediate clean settlement if scrolled past or interrupted (`src/components/MotionPrimitives.tsx`).
- **Kinetic Typography Typing Headings (`KineticHeading`, Main Application Only):** Added a dedicated natural character-by-character typing reveal component (`KineticHeading`) with subtle `.kinetic-typing-caret` feedback that smoothly fades on completion, zero layout shift via invisible flow reservation, and route/visit deduplication so tab switches or revisits do not replay unnecessarily. Applied via `PageHeading` (`src/components/ui.tsx`) and primary headings across `Dashboard.tsx`, `Workspace.tsx`, `CommunicateView.tsx`, `Courtroom.tsx`, `Timeline.tsx`, `Proposals.tsx`, and `ClientSignOff.tsx`.

---

## 3. Modified Features

- **Workspace Step Flows (`src/pages/Workspace.tsx`, `ClarifyView.tsx`, `PrepareView.tsx`, `CommunicateView.tsx`) *(Uncommitted vs `origin/main`)*:** Integrated interactive Smart Text Extraction, 7-stage `RequestToBriefSequence`, Live Document Typing replay/skip controls, and contextual shortcuts to Digital Sign-Offs, Project Timelines, and Courtroom Disputes.
- **Client Connect (`src/pages/ClientConnect.tsx`) *(Uncommitted vs `origin/main`)*:** Fixed layout fitting when top navigation bar mode is active and embedded `AutoRemindersPanel`.
- **Briefs Deletion Cascade (`server/index.ts`) *(Audit fix)*:** `DELETE /api/briefs/:id` now clears `briefId` references cleanly on linked `courtroomCases` records (`briefId: null`) alongside `emails` and `approvals`, avoiding dangling foreign IDs while preserving historical dispute verdicts.

---

## 4. Bug Fixes

- **Fixed `TextScramble` getting stuck on random glyphs & jittering *(Audit fix)*:** Resolved a React effect race/cleanup bug where toggling `active` or unmounting/scrolling away before `durationMs` elapsed cleared animation timers without resetting `frameState`, leaving partial scrambled glyphs in headings (`src/components/MotionPrimitives.tsx`).
- **Fixed malformed timeline phase dates crashing ICS exports *(Audit fix)*:** Hardened `PATCH /api/timelines/:id` with `normalizeTimelinePhases` and added `sanitizeIsoDate` inside `buildTimelineIcs` (`src/engine/timelineGenerator.ts`, `server/index.ts`) so invalid client-supplied dates cannot cause `RangeError: Invalid time value` (HTTP 500) on `/api/timelines/:id/ics` or `/api/calendar/feed/:tokenFile.ics`.
- **Fixed landing kinetic typography & email composer top-toolbar fit *(Uncommitted vs `origin/main`)*:** Stabilized kinetic typography rendering in `Hero.tsx` / `Landing.tsx` and constrained `EmailComposer` width/overflow inside top-navigation workspace layout.
- **Fixed Sign-In / API proxy error handling & loopback origin matching *(Local fix vs `origin/main`)*:** Added a clean JSON `503` error responder on Vite's `/api` proxy when port `8787` is unreachable (`vite.config.ts`), improved `src/lib/api.ts` error messaging when gateway/proxy `5xx` responses lack a JSON error body instead of surfacing a generic `"That request could not be completed."`, and updated `originIsAllowed()` (`server/index.ts`) so local loopback host aliases (`localhost`, `127.0.0.1`, `[::1]`) are accepted cleanly during local dev sign-in.

---

## 5. Security Improvements

- **Calendar feed token hashing & encryption at rest *(Audit fix)*:** Upgraded `ensureCalendarFeedToken` (`server/index.ts`, `server/db.ts`) to store `calendarFeedTokenHash` (SHA-256) and `encryptedCalendarFeedToken` (AES-256-GCM) with transparent migration for any legacy plaintext `calendarFeedToken` records. Verified via `server/security.test.ts` that raw calendar feed tokens are no longer stored in plaintext.
- **Public & AI endpoint rate limiting and array caps *(Audit fix)*:** Added rate limiting on `GET /api/calendar/feed/:tokenFile` (`60 / 10m`), `GET /api/approvals/public/:token` (`120 / 10m`), `POST /api/timelines/generate` (`30 / 10m`), and `POST /api/courtroom/cases/:id/respond` (`30 / 10m`), plus upper bounds on `supportingDocs` (last 12) and `benchAnswers` (last 20) (`server/index.ts`).
- **Nodemailer transport hardening *(Audit fix)*:** Explicitly configured `disableFileAccess: true` and `disableUrlAccess: true` in `createSmtpTransporter` (`server/mailer.ts`) to mitigate local-file-read and URL-fetch gadgets in `nodemailer` SMTP message normalization.
- **Vercel static route CSP header parity & optional strict Postgres TLS *(Audit fix)*:** Added `Content-Security-Policy` headers for `/((?!api/).*)` in `vercel.json` matching Express CSP rules, and added opt-in `DATABASE_SSL_REJECT_UNAUTHORIZED=true` support in `server/db.ts`.

---

## 6. Performance Improvements

- **Reduced `TextScramble` re-render cadence & layout shift *(Audit fix)*:** Adjusted scramble tick cadence to `56ms`, narrowed frontier highlight to 2 characters, preserved punctuation/symbols, and switched to case-matched glyphs to eliminate horizontal bounding-box jitter on landing headings (`src/components/MotionPrimitives.tsx`).
- **Hardware-accelerated clip-path & transform transitions *(Uncommitted vs `origin/main` & smoothness tuning)*:** Refined `.btn` and `.interactive-card` hover/focus transition curves (`cubic-bezier(0.22, 1, 0.36, 1)`), removed expensive `filter` transitions on interactive buttons, added desktop `will-change: transform` hints where appropriate, and preserved `prefers-reduced-motion` and Focus/Simple Mode bypasses (`src/index.css`, `src/lib/motion.ts`, `src/lib/useClipReveal.ts`).
- **Mobile & touch smoothness optimizations *(Local performance fix)*:** Added mobile/coarse-pointer media rules eliminating 300ms tap delay (`touch-action: manipulation`), removing stacked per-card `backdrop-filter` and resting `will-change` GPU allocations during mobile scroll, scoping hover transforms/sheens to fine pointers (`@media (hover: hover)`), adding mobile drawer body scroll-lock + `overscroll-contain` (`src/components/AppShell.tsx`), fixing zero-area `[data-clip-reveal]` clip-path shapes (`inset(0 92%...)`/`polygon(... 92% ...)`) and bypassing mobile clip/custom-cursor layers below `768px` (`src/index.css`, `src/lib/useClipReveal.ts`, `src/components/CustomCursor.tsx`), and removing mobile per-frame `getBoundingClientRect` / section-state churn and non-passive wheel listeners on viewports `< 1024px` (`src/pages/Landing.tsx`, `src/components/landing/cursorMotion.ts`).

---

## 7. Dependencies

- **Package changes vs `origin/main`:** None (`package.json` and `package-lock.json` are unchanged vs `ee98b1f`).
- **Pending major security upgrades (not auto-applied due to breaking major semver jumps):**
  - `nodemailer` (`^7.0.13` installed vs `10.6.6` required by `npm audit fix --force`) — 1 high production advisory group (`<=10.1.3`); partially mitigated in code via strict email regex validation, `stripHeaderControlChars`, `text`/`html`-only payloads, and `disableFileAccess: true` / `disableUrlAccess: true`.
  - `vitest` devDependency (`^3.1.3` installed vs `5.1.2` required by `npm audit fix --force`) — dev/test-only advisories via `@vitest/mocker` and `tinypool`.

---

## 8. Known Issues

- **NPM audit major-version advisories remain open:** `nodemailer@7.0.13` (production, High) and `vitest@3.1.3` (`@vitest/mocker` / `tinypool`, dev-only, Critical) require breaking major version upgrades (`nodemailer@10.6.6`, `vitest@5.1.2`) and await maintainer approval.
- **Bundle chunk size warning in Vite:** Production build emits a notice that `dist/assets/index-DFuHgpqy.js` (`859.48 kB`, gzip `243.40 kB`) exceeds the default 500 kB Vite warning threshold (non-blocking).
- **Single-node JSON / in-memory rate-limit assumptions:** When `DATABASE_URL` is unset, storage uses local `DATA_DIR/briefready.json`; in-memory `rateLimit` maps reset per serverless cold start or process restart.
- **Postgres SSL default:** `DATABASE_SSL_REJECT_UNAUTHORIZED` defaults to `false` for compatibility with managed Postgres pools unless explicitly set to `'true'`.
