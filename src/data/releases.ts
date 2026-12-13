export type ReleaseCategory = 'promised' | 'feature' | 'ui' | 'security';

export interface ReleaseChangeItem {
  title: string;
  category: ReleaseCategory;
  summary: string;
  to?: string;
  actionLabel?: string;
}

export interface ReleaseEntry {
  version: string;
  title: string;
  date: string;
  badge: string;
  summary: string;
  items: ReleaseChangeItem[];
}

export const CURRENT_VERSION = 'v1.4.0';

export const RELEASES: ReleaseEntry[] = [
  {
    version: 'v1.4.0',
    title: 'Promised Delivery Systems, Focus Mode & Workspace Polish',
    date: 'Current Release',
    badge: 'Latest',
    summary:
      'Turns clarified project briefs into formally signed client agreements, synchronized calendars, and automated client follow-ups — wrapped in calmer controls and unified confirmation prompts.',
    items: [
      {
        title: 'Digital Sign-off and Agreement System',
        category: 'promised',
        summary:
          'Send project briefs, quotations, and scope changes via tokenized client portals (/approve/:token) recording digital acknowledgements, timestamps, SHA-256 snapshot digests, and full version audit trails.',
        to: '/approvals',
        actionLabel: 'Open Sign-Offs',
      },
      {
        title: 'Automatic Project Timeline & Calendar Integration',
        category: 'promised',
        summary:
          'Convert confirmed briefs into 4 editable phases of milestones, tasks, owners, and deadlines with Google Calendar event templates, .ics exports (with 1-day deadline reminders), and a live calendar feed URL.',
        to: '/timeline',
        actionLabel: 'Open Timeline',
      },
      {
        title: 'Automated Follow-up Reminders',
        category: 'promised',
        summary:
          'Automatically detects pending digital approvals, unanswered clarification questions, and overdue client feedback across projects with configurable follow-up cadence, snooze (+2d), and email sweeps.',
        to: '/client-connect?tab=reminders',
        actionLabel: 'Open Auto-Reminders',
      },
      {
        title: 'Focus / Simple Mode + Blinking Eye Toggle',
        category: 'ui',
        summary:
          'Added a one-click Focus / Simple mode Eye button directly in the landing and workspace toolbars (plus Settings) that switches to distraction-free flat panels with fewer transitions.',
        to: '/settings',
        actionLabel: 'Open Settings',
      },
      {
        title: 'Custom Business Card Photo & Prompts',
        category: 'feature',
        summary:
          'Upload a circular avatar photo (PNG, JPEG, or WebP) and add up to 3 custom prompts on your shareable business card across previews, PNG/PDF exports, and vCard downloads — replacing the default slogan.',
        to: '/profile',
        actionLabel: 'Customize Business Card',
      },
      {
        title: 'Unified Delete Confirmation Prompts & Account Password Change',
        category: 'ui',
        summary:
          'Replaced native browser confirms and immediate delete buttons with an accessible theme-matched confirmation dialog app-wide, added in-app Change Password on Profile, and balanced Step 4 Communicate layout.',
        to: '/profile',
        actionLabel: 'Open Profile',
      },
    ],
  },
  {
    version: 'v1.3.0',
    title: 'Simulated Courtroom Dispute Resolution & Motion Design System',
    date: 'Recent Update',
    badge: 'Major',
    summary:
      'Introduced the 7-stage Simulated Courtroom, Command Palette (Ctrl+K), OKLCH gradients with alpha borders, and purposeful UI motion upgrades.',
    items: [
      {
        title: 'Simulated Courtroom — Project Dispute Resolution',
        category: 'feature',
        summary:
          'Examines original client requests, confirmed scope, clarification emails, signed approvals, and custom exhibits across Client’s Lawyer, Developer’s Lawyer, and Neutral Judge roles to deliver an evidence-traceable verdict.',
        to: '/courtroom',
        actionLabel: 'Open Dispute Simulator',
      },
      {
        title: 'Global Command Palette (Ctrl+K / Cmd+K)',
        category: 'ui',
        summary:
          'Jump across projects, sign-offs, timelines, courtroom cases, appearance settings, and theme toggles directly from your keyboard.',
      },
      {
        title: 'Alpha Borders, OKLCH Gradients & Kinetic Typography',
        category: 'ui',
        summary:
          'Translucent theme-adaptive borders, in-oklch color interpolation gradients, landing Text Scramble headings, and Workspace natural typing titles.',
      },
      {
        title: 'Security & Stability Audit Hardening',
        category: 'security',
        summary:
          'Encrypted calendar feed tokens at rest, tightened rate limits across public/AI routes, sanitized ICS date generation, hardened SMTP transport settings, and matched CSP headers across Express and Vercel.',
      },
    ],
  },
  {
    version: 'v1.2.0',
    title: 'Scope Clarity Engine, Custom Workspaces & Client Business Cards',
    date: 'Foundation',
    badge: 'Core',
    summary:
      'Established BriefReady’s rule-based request analysis, interactive client reply updates, Project Passports, custom workspaces, and account protections.',
    items: [
      {
        title: 'Request Analyzer, Reply Processor & Dependency Progress',
        category: 'feature',
        summary:
          'Separates vague requests into Confirmed, Unclear, and Missing decisions with live Dependency Resolution progress cards and automatic brief updates when clients reply.',
        to: '/workspace?demo=1',
        actionLabel: 'Try Demo Workspace',
      },
      {
        title: 'Workspace Personalities & Custom Cursors',
        category: 'ui',
        summary:
          'Curated workspace presets plus saveable custom personalities, symmetrical Accent Palettes, pen/quill/spotlight cursors, and switchable top-bar vs. left-sidebar navigation.',
      },
      {
        title: 'Shareable Profile Business Card (QR & PDF) + 2FA Security',
        category: 'security',
        summary:
          'Downloadable client business cards with portfolio QR codes and PDF export, optional 6-digit email two-factor sign-in, and two-step email-verified account deletion.',
      },
    ],
  },
];
