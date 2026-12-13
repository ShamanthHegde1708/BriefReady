import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  ExternalLink,
  FileSignature,
  Gavel,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CURRENT_VERSION } from '../data/releases';
import { useAuth } from '../lib/auth';
import { Modal } from './ui';

export type HelpTab = 'overview' | 'login' | 'app-password';

const OPEN_HELP_EVENT = 'briefready:open-help';

/** Opens the interactive Help & Setup Guide modal on any tab. */
export function openHelpGuide(tab: HelpTab = 'overview'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<HelpTab>(OPEN_HELP_EVENT, { detail: tab }));
  }
}

export function HelpGuideModal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<HelpTab>('overview');

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<HelpTab | undefined>).detail;
      if (detail === 'overview' || detail === 'login' || detail === 'app-password') {
        setTab(detail);
      } else {
        setTab('overview');
      }
      setOpen(true);
    };
    window.addEventListener(OPEN_HELP_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_HELP_EVENT, onOpen);
  }, []);

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="BriefReady Help & Quick Guide"
      description="Walkthrough of the workspace, how to sign in, and how to set up your 16-character Google App Password for email sending."
      wide
      fullScreenMobile
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => go('/whats-new')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong hover:underline"
          >
            <Sparkles className="h-3.5 w-3.5" />
            See What&apos;s New ({CURRENT_VERSION})
          </button>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-4 sm:min-h-[24rem]">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Help guide topics">
          {(
            [
              ['overview', 'App walkthrough', Compass],
              ['login', 'How to sign in', LogIn],
              ['app-password', '16-digit App Password', KeyRound],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-accent-strong'
                    : 'border-line bg-surface2 text-muted hover:border-linestrong hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <div key={tab} className="tab-panel-enter">
        {tab === 'overview' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-line bg-surface2/70 p-4">
              <p className="font-medium text-ink">The 4-step BriefReady workflow</p>
              <ol className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                <li className="rounded-xl border border-line bg-surface p-3">
                  <span className="font-mono text-[10px] font-semibold text-accent-strong">01 UNDERSTAND</span>
                  <p className="mt-1 font-medium text-ink">Paste any client request</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Paste a messy email, chat message, or project note and click <strong>Analyze request</strong>.
                  </p>
                </li>
                <li className="rounded-xl border border-line bg-surface p-3">
                  <span className="font-mono text-[10px] font-semibold text-accent-strong">02 CLARIFY</span>
                  <p className="mt-1 font-medium text-ink">Separate facts from gaps</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Review <strong>Confirmed</strong>, <strong>Unclear</strong>, and <strong>Missing</strong> decisions plus the live Dependency meter.
                  </p>
                </li>
                <li className="rounded-xl border border-line bg-surface p-3">
                  <span className="font-mono text-[10px] font-semibold text-accent-strong">03 PREPARE</span>
                  <p className="mt-1 font-medium text-ink">Refine brief &amp; deliverables</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Edit sections, check off deliverables, preview the Project Passport card, or export your brief.
                  </p>
                </li>
                <li className="rounded-xl border border-line bg-surface p-3">
                  <span className="font-mono text-[10px] font-semibold text-accent-strong">04 COMMUNICATE</span>
                  <p className="mt-1 font-medium text-ink">Send questions &amp; apply replies</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Draft follow-up emails via Client Connect or paste the client&apos;s reply to update your brief automatically.
                  </p>
                </li>
              </ol>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => go('/approvals')}
                className="rounded-xl border border-line bg-surface2/60 p-3 text-left transition-colors hover:border-[color:var(--accent-line)]"
              >
                <p className="flex items-center gap-1.5 font-medium text-ink">
                  <FileSignature className="h-3.5 w-3.5 text-accent-strong" /> Sign-Offs
                </p>
                <p className="mt-1 text-[11px] text-muted">Share tokenized agreement links with timestamps &amp; version history.</p>
              </button>
              <button
                type="button"
                onClick={() => go('/timeline')}
                className="rounded-xl border border-line bg-surface2/60 p-3 text-left transition-colors hover:border-[color:var(--accent-line)]"
              >
                <p className="flex items-center gap-1.5 font-medium text-ink">
                  <Calendar className="h-3.5 w-3.5 text-accent-strong" /> Timeline &amp; Calendar
                </p>
                <p className="mt-1 text-[11px] text-muted">Generate phases, deadlines &amp; sync to Google Calendar or .ics feeds.</p>
              </button>
              <button
                type="button"
                onClick={() => go('/courtroom')}
                className="rounded-xl border border-line bg-surface2/60 p-3 text-left transition-colors hover:border-[color:var(--accent-line)]"
              >
                <p className="flex items-center gap-1.5 font-medium text-ink">
                  <Gavel className="h-3.5 w-3.5 text-accent-strong" /> Dispute Simulator
                </p>
                <p className="mt-1 text-[11px] text-muted">Audit scope disputes against saved briefs, emails &amp; approvals.</p>
              </button>
            </div>

            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
              <span><strong>Shortcuts:</strong> Press <kbd className="rounded border border-line bg-surface2 px-1.5 py-0.5 font-mono text-[10px]">Ctrl+K</kbd> to jump anywhere.</span>
              <span>Click the <strong>Eye</strong> icon in the toolbar for distraction-free Focus Mode, or the <strong>Pen</strong> icon for Personalities &amp; Cursors.</span>
            </p>
          </div>
        )}

        {tab === 'login' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-line bg-surface2/70 p-4">
              <p className="flex items-center gap-1.5 font-medium text-ink">
                <BookOpen className="h-4 w-4 text-accent-strong" /> How to register and sign in
              </p>
              <ol className="mt-2.5 list-decimal space-y-2 pl-4 text-[11px] leading-relaxed text-muted">
                <li>
                  <strong className="text-ink">Create an account or try the Demo:</strong> Visit{' '}
                  <strong className="text-ink">Register</strong> (<span className="font-mono">/register</span>) with your name, email, and an 8+ character password—or open{' '}
                  <strong className="text-ink">Workspace Demo</strong> (<span className="font-mono">/workspace?demo=1</span>) without signing in to test first.
                </li>
                <li>
                  <strong className="text-ink">Sign in:</strong> Open <strong className="text-ink">Login</strong> (<span className="font-mono">/login</span>), enter your email and password, and keep <strong className="text-ink">Remember me</strong> checked if you want to stay signed in on this browser.
                </li>
                <li>
                  <strong className="text-ink">2-Factor Email Verification (if enabled):</strong> If you enabled optional 2FA in Profile, check your inbox for the 6-digit security code and enter it on the verification screen (or click <em>Resend code</em>).
                </li>
                <li>
                  <strong className="text-ink">Forgot or change password:</strong> Click <strong className="text-ink">Forgot password?</strong> on Login to receive a reset link, or visit <strong className="text-ink">Profile → Account &amp; security</strong> once signed in to update your password.
                </li>
              </ol>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user ? (
                <>
                  <button type="button" onClick={() => go('/profile')} className="btn btn-primary btn-sm">
                    Open Profile &amp; Security <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => go('/workspace')} className="btn btn-secondary btn-sm">
                    Open Workspace
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => go('/login')} className="btn btn-primary btn-sm">
                    Go to Sign In <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => go('/register')} className="btn btn-secondary btn-sm">
                    Create Account
                  </button>
                  <button type="button" onClick={() => go('/workspace?demo=1')} className="btn btn-ghost btn-sm">
                    Try Demo First
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {tab === 'app-password' && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-2.5 rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] p-3.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
              <div className="text-[11px] leading-relaxed text-muted">
                <p className="font-semibold text-ink">Why Google asks for a 16-character App Password</p>
                <p className="mt-0.5">
                  Google blocks regular Gmail passwords for third-party SMTP apps. Creating a one-time 16-character{' '}
                  <strong className="text-ink">Google App Password</strong> lets BriefReady send client emails from your Gmail safely without ever storing your main Google password.
                </p>
              </div>
            </div>

            <ol className="space-y-2.5 text-[11px] leading-relaxed text-muted">
              <li className="rounded-xl border border-line bg-surface2/60 p-3">
                <p className="font-semibold text-ink">Step 1 — Turn ON 2-Step Verification on your Google Account</p>
                <p className="mt-0.5">
                  Open{' '}
                  <a
                    href="https://myaccount.google.com/security"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-accent-strong hover:underline"
                  >
                    Google Security Settings <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  and make sure <strong className="text-ink">2-Step Verification</strong> is enabled (Google hides the App Passwords option until this is turned on).
                </p>
              </li>

              <li className="rounded-xl border border-line bg-surface2/60 p-3">
                <p className="font-semibold text-ink">Step 2 — Generate your 16-character App Password</p>
                <p className="mt-0.5">
                  Open{' '}
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-accent-strong hover:underline"
                  >
                    Google App Passwords <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  (or search &ldquo;App passwords&rdquo; in Google Account settings), enter{' '}
                  <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink">BriefReady</code> as the app name, and click <strong className="text-ink">Create</strong>. Copy the generated 16-letter code (for example{' '}
                  <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink">abcd efgh ijkl mnop</code>; spaces are fine).
                </p>
              </li>

              <li className="rounded-xl border border-line bg-surface2/60 p-3">
                <p className="font-semibold text-ink">Step 3 — Enter details in BriefReady Settings</p>
                <p className="mt-0.5">
                  Go to <strong className="text-ink">Settings → Email delivery</strong> (or click <em>Configure email delivery</em> inside Email Composer), pick <strong className="text-ink">Gmail</strong>, fill in your <strong className="text-ink">From address</strong> &amp; <strong className="text-ink">Gmail address</strong>, and paste the 16-character code into the password box.
                </p>
              </li>

              <li className="rounded-xl border border-line bg-surface2/60 p-3">
                <p className="font-semibold text-ink">Step 4 — Verify with a test email</p>
                <p className="mt-0.5">
                  Click <strong className="text-ink">Save &amp; send test email</strong>. Your credentials are verified via Gmail SMTP and stored encrypted on the BriefReady server.
                </p>
              </li>
            </ol>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface2/60 px-3.5 py-2.5 text-[11px] text-muted">
              <span>
                <strong className="text-ink">Prefer not to create one?</strong> Click <strong>Go to Gmail</strong> in any Email Composer draft or switch to <strong>Resend API</strong>.
              </span>
              {user && (
                <button
                  type="button"
                  onClick={() => go('/settings#email-delivery')}
                  className="btn btn-primary btn-sm shrink-0"
                >
                  <Mail className="h-3.5 w-3.5" /> Open Email Settings
                </button>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </Modal>
  );
}
