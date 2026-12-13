# Changelog

All notable changes in BriefReady compared against the prior baseline on `origin/main` (`ee98b1f` — *"Fix email draft updates when applying client replies"*), now published in `ac6ea96` on `main`.

> **Release Baseline Note:**
> - **Previously on `origin/main` (`ee98b1f`):** Core request analyzer, client reply processor, dependency visualizer, Project Passport v1, workspace personalities, custom cursors, profile business card + QR/PDF export, optional 2FA, two-step account deletion, and Error/404 pages.
> - **Major release pushed to `origin/main` (`ac6ea96`):** All three promised workflow systems (**Digital Sign-off & Agreement System**, **Automatic Project Timeline & Calendar Integration**, **Automated Follow-up Reminders**), plus **Simulated Courtroom Dispute Resolution**, Command Palette (`Ctrl+K`), Alpha Borders & OKLCH gradients, the Premium Motion System, Change Password, Focus / Simple Mode with blinking-eye toolbar toggle, unified Delete Confirmation prompts, security hardening, and mobile smoothness fixes.

---

## Promised Additions — Headline Client & Delivery Systems

These three flagship additions fulfill the core workflow promise of turning confirmed briefs into enforceable approvals, live synchronized schedules, and proactive client follow-ups:

### 1. Digital Sign-off and Agreement System
- **What changed:** Built a full versioned digital agreement and client approval workflow allowing clients to formally **approve project briefs, quotations, and scope changes** (or request specific changes) via recorded acknowledgements with server timestamps, client identity, audit notes, immutable SHA-256 `snapshotHash` integrity digests, and a chronological version/event history (`created`, `shared`, `approved`, `changes_requested`).
- **Routes & UI:** **Sign-Offs** page (`/approvals`) and tokenized public client portal (`/approve/:token`, no client login required).
- **Backend & Storage:** `GET /api/approvals`, `POST /api/approvals`, `DELETE /api/approvals/:id`, `GET /api/approvals/public/:token`, `POST /api/approvals/public/:token/respond`.
- **Relevant files:** `src/pages/Approvals.tsx`, `src/pages/ClientSignOff.tsx`, `server/index.ts`, `server/db.ts`, `src/lib/records.ts`.
- **User-facing impact:** Replaces informal "looks good" messages with auditable, timestamped digital sign-offs backed by version history.

### 2. Automatic Project Timeline and Calendar Integration
- **What changed:** Added an automated project scheduler that converts approved briefs and deliverables into structured **phases, milestones, tasks, owners, and deadlines** (`Kickoff & Client Handoff`, `Foundation & Core Deliverables`, `Features & Integrations`, `Review, QA & Launch`), synchronized with **Google Calendar** via direct one-click **Add to Google Calendar** event templates, downloadable `.ics` schedules with 1-day-ahead deadline alarms, and a private tokenized **live calendar subscription feed** (`/api/calendar/feed/:tokenFile.ics`).
- **Routes & UI:** **Timeline** page (`/timeline`).
- **Backend & Storage:** `GET /api/calendar/status`, `GET /api/calendar/feed/:tokenFile`, `GET /api/timelines`, `POST /api/timelines/generate`, `PATCH /api/timelines/:id`, `DELETE /api/timelines/:id`, `GET /api/timelines/:id/ics`.
- **Relevant files:** `src/pages/Timeline.tsx`, `src/engine/timelineGenerator.ts`, `src/engine/timelineGenerator.test.ts`, `server/index.ts`, `server/db.ts`.
- **User-facing impact:** Turns approved briefs directly into live milestones, task checklists, deadline reminders, and synchronized Google Calendar schedules.

### 3. Automated Follow-up Reminders
- **What changed:** Added proactive client follow-up detection and reminder dispatch covering **pending digital sign-offs**, **unanswered clarification questions**, and **overdue client feedback** across projects. Users can configure reminder cadence (`1–14 days` UI presets / `1–30 days` API), toggle reminder categories, customize draft follow-up messages, snooze (`+2d`), dismiss items, or trigger automatic reminder sweeps.
- **Routes & UI:** **Client Connect** → **Auto-Reminders** tab (`/connect?tab=reminders`).
- **Backend & Storage:** `GET /api/reminders`, `PATCH /api/reminders/settings`, `PATCH /api/reminders/:id`, `POST /api/reminders/:id/send`, `POST /api/reminders/sweep`.
- **Relevant files:** `src/components/workspace/AutoRemindersPanel.tsx`, `src/pages/ClientConnect.tsx`, `server/index.ts`, `server/db.ts`, `src/lib/records.ts`.
- **User-facing impact:** Keeps approvals, open client questions, and overdue feedback moving automatically without manual spreadsheet tracking.

---

## 1. Additional New Features Added

> Note: Detailed technical breakdowns for the three headline **Promised Additions** above appear in the top section; remaining new platform features follow below.

### What's New & Interactive Help Guide *(Local additions vs `origin/main` `e261c62`)*
- **What changed:** Added a dedicated **What's New / Version Changes** view (`/whats-new`, `src/pages/WhatsNew.tsx`, `src/data/releases.ts`) displaying structured releases (`v1.4.0`–`v1.2.0`) with category filters (`Promised additions`, `Features`, `UI & smooth flow`, `Security`), plus a global **Help & Quick Guide** dialog (`src/components/HelpGuideModal.tsx`) accessible from the toolbars, drawers, Settings, Login, Email Delivery Setup, and Command Palette with step-by-step walkthroughs for the 4-step workflow, Sign-in / 2FA, and 16-character Google App Password setup.
- **Relevant files:** `src/pages/WhatsNew.tsx`, `src/data/releases.ts`, `src/components/HelpGuideModal.tsx`, `src/App.tsx`, `src/components/AppShell.tsx`, `src/components/Navbar.tsx`, `src/pages/Settings.tsx`, `src/pages/Login.tsx`, `src/components/EmailDeliverySetup.tsx`, `src/components/CommandPalette.tsx`.
- **User-facing impact:** Users can inspect shipped version changes in-app and open contextual setup guidance for login and Gmail App Passwords from any screen.

### Simulated Courtroom — Project Dispute Resolution *(Included in `ac6ea96`)*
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
- **Communicate Right-Column Guardrail Placement *(Included in `ac6ea96`)*:** Moved the **"What the email will never do"** card into the right `<aside>` column directly below the **"Draft Email to Client"** (Client Connect) card and above **"Plain-text draft"** in `src/components/workspace/CommunicateView.tsx` so Step 4 visually balances cleanly while keeping the guardrail summary beside the email workflow.
- **Symmetrical Palette & Mode Grid Spacing *(Included in `bcbed2f` / `93e37b4`)*:** Converted the 10-swatch Accent Palette group in `src/components/AppearanceStudio.tsx` from variable-width wrapped pills to a uniform 2-column grid (`grid-cols-2 gap-2`, matching the 3-column Mode row above it with identical `8px` spacing and equal card widths) and tuned `AppShell.tsx` top toolbar spacing so `More tools` stays cleanly separated from right-side utility icons at `1280px`.
- **Business Card Photo Upload, Custom Tagline & Default Slogan Removal:** Added cropped raster photo upload (`PNG`/`JPEG`/`WebP`) inside `Profile` for the avatar frame and `BusinessCard` PNG/PDF exports (`avatarPhoto`, validated & stored safely on `/api/auth/profile` while blocking SVGs/external URLs), removed the hardcoded *"Less guessing. Better beginnings."* slogan from business cards/exports/vCards, and added an interactive up-to-3 custom **Tagline** editor (`cardPrompts`) (`src/pages/Profile.tsx`, `src/components/BusinessCard.tsx`, `src/components/ui.tsx`, `server/security.ts`, `server/index.ts`, `server/db.ts`).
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
- **Nodemailer transport & address parser hardening *(Audit fix & post-audit refinement)*:** Explicitly configured `disableFileAccess: true` and `disableUrlAccess: true` in `createSmtpTransporter` (`server/mailer.ts`), hardened `isValidEmail` to reject `< > ; " ' ( ) , \` delimiter/comment characters, capped `parseEmailList` to 25 recipients / 4096 bytes, and filtered recipients in `sendMail` (`server/security.ts`, `server/mailer.ts`) to prevent address-parser edge cases before reaching `nodemailer`.
- **Vercel static route CSP header parity & optional strict Postgres TLS *(Audit fix)*:** Added `Content-Security-Policy` headers for `/((?!api/).*)` in `vercel.json` matching Express CSP rules, and added opt-in `DATABASE_SSL_REJECT_UNAUTHORIZED=true` support in `server/db.ts`.

---

## 6. Performance Improvements

- **Reduced `TextScramble` re-render cadence & layout shift *(Audit fix)*:** Adjusted scramble tick cadence to `56ms`, narrowed frontier highlight to 2 characters, preserved punctuation/symbols, and switched to case-matched glyphs to eliminate horizontal bounding-box jitter on landing headings (`src/components/MotionPrimitives.tsx`).
- **Hardware-accelerated clip-path & transform transitions *(Uncommitted vs `origin/main` & smoothness tuning)*:** Refined `.btn` and `.interactive-card` hover/focus transition curves (`cubic-bezier(0.22, 1, 0.36, 1)`), removed expensive `filter` transitions on interactive buttons, added desktop `will-change: transform` hints where appropriate, and preserved `prefers-reduced-motion` and Focus/Simple Mode bypasses (`src/index.css`, `src/lib/motion.ts`, `src/lib/useClipReveal.ts`).
- **Mobile & touch smoothness optimizations *(Local performance fix)*:** Added mobile/coarse-pointer media rules eliminating 300ms tap delay (`touch-action: manipulation`), removing stacked per-card `backdrop-filter` and resting `will-change` GPU allocations during mobile scroll, scoping hover transforms/sheens to fine pointers (`@media (hover: hover)`), adding mobile drawer body scroll-lock + `overscroll-contain` (`src/components/AppShell.tsx`), fixing zero-area `[data-clip-reveal]` clip-path shapes (`inset(0 92%...)`/`polygon(... 92% ...)`) and bypassing mobile clip/custom-cursor layers below `768px` (`src/index.css`, `src/lib/useClipReveal.ts`, `src/components/CustomCursor.tsx`), and removing mobile per-frame `getBoundingClientRect` / section-state churn and non-passive wheel listeners on viewports `< 1024px` (`src/pages/Landing.tsx`, `src/components/landing/cursorMotion.ts`).
- **Modal & Drawer stability and tab-switching smoothness *(Local stability & smoothness refinement)*:** Stabilized `onClose` listener refs and body scroll locks inside `Modal` (`src/components/ui.tsx`) and `AppearanceDrawer` (`src/components/AppearanceStudio.tsx`), added `overscroll-contain` to scrollable modal/drawer regions, and added `.tab-panel-enter` transitions + stable height reservations in `HelpGuideModal` and `WhatsNew` (`src/components/HelpGuideModal.tsx`, `src/pages/WhatsNew.tsx`).

---

## 7. Dependencies

- **Package changes vs `origin/main`:** None (`package.json` and `package-lock.json` are unchanged vs `ee98b1f`).
- **Pending major security upgrades (not auto-applied due to breaking major semver jumps):**
  - `nodemailer` (`^7.0.13` installed vs `10.6.6` required by `npm audit fix --force`) — 1 high production advisory group (`<=10.1.3`); partially mitigated in code via strict email regex validation, `stripHeaderControlChars`, `text`/`html`-only payloads, and `disableFileAccess: true` / `disableUrlAccess: true`.
  - `vitest` devDependency (`^3.1.3` installed vs `5.1.2` required by `npm audit fix --force`) — dev/test-only advisories via `@vitest/mocker` and `tinypool`.

---

## 8. Known Issues

- **NPM audit major-version advisories remain open:** `nodemailer@7.0.13` (production, High) and `vitest@3.1.3` (`@vitest/mocker` / `tinypool`, dev-only, Critical) require breaking major version upgrades (`nodemailer@10.6.6`, `vitest@5.1.2`) and await maintainer approval.
- **Bundle chunk size warning in Vite:** Production build emits a notice that `dist/assets/index-Df4ffTSj.js` (`885.69 kB`, gzip `249.69 kB`) exceeds the default 500 kB Vite warning threshold (non-blocking).
- **Single-node JSON / in-memory rate-limit assumptions:** When `DATABASE_URL` is unset, storage uses local `DATA_DIR/briefready.json`; in-memory `rateLimit` maps reset per serverless cold start or process restart.
- **Postgres SSL default:** `DATABASE_SSL_REJECT_UNAUTHORIZED` defaults to `false` for compatibility with managed Postgres pools unless explicitly set to `'true'`.
