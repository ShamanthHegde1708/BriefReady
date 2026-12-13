import { ArrowRight, Eye, HelpCircle, Mail, Palette, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppearanceControls, AppearancePreview } from '../components/AppearanceStudio';
import { EmailDeliverySetup } from '../components/EmailDeliverySetup';
import { openHelpGuide } from '../components/HelpGuideModal';
import { ThemeToggle } from '../components/ThemeToggle';
import { PageHeading, ProfileAvatar } from '../components/ui';
import { CURRENT_VERSION } from '../data/releases';
import { useAppearance } from '../lib/appearance';
import { useAuth } from '../lib/auth';

export function Settings() {
  const { user } = useAuth();
  const { appearance, setAppearance } = useAppearance();

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Settings & themes"
        title="Make it yours."
        description="Appearance, delivery, and workspace preferences. Appearance is stored on this device so it applies the moment the page loads."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-accent" />
            <h2 className="text-lg text-ink">Appearance studio</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Light, dark, and system modes. Interface, heading, and document fonts. Size, density, and a pastel accent
            palette — all applied instantly.
          </p>
          <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.38fr)]">
            <div className="xl:sticky xl:top-24">
              <AppearancePreview />
              <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-surface2 px-3 py-2">
                <span className="text-[11px] text-muted">Quick theme</span>
                <ThemeToggle compact />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
                    <Eye className="h-3.5 w-3.5 text-accent" /> Focus / Simple mode
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-muted">
                    Minimal look &amp; fewer transitions
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.focusMode}
                  onClick={() => setAppearance({ focusMode: !appearance.focusMode })}
                  className={`btn btn-sm shrink-0 !px-2.5 !py-1 !text-[11px] ${
                    appearance.focusMode ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  {appearance.focusMode ? 'On' : 'Off'}
                </button>
              </div>
            </div>
            <AppearanceControls showFocusToggle={false} />
          </div>
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section className="interactive-card reveal reveal-2 rounded-[22px] border border-line bg-surface p-5">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-accent" />
              <h2 className="text-lg text-ink">Profile &amp; security</h2>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface2 px-3.5 py-3">
              <ProfileAvatar name={user?.name} photo={user?.avatarPhoto} size="md" bordered />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink">{user?.name}</p>
                <p className="truncate text-[11px] text-muted">{user?.email}</p>
              </div>
              <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                {user?.twoFactorEnabled ? '2FA on' : '2FA optional'}
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Edit your contact details, download your QR business card, manage 2FA, or delete your account from your Profile page.
            </p>
            <Link to="/profile" className="btn btn-primary btn-sm mt-3 w-full">
              Open profile &amp; business card <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          <section id="email-delivery" className="interactive-card reveal reveal-3 rounded-[22px] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <Mail className="h-4 w-4 text-accent" />
              <h2 className="text-lg text-ink">Email delivery</h2>
            </div>
            <EmailDeliverySetup />
          </section>

          <section className="rounded-[22px] border border-line bg-surface2 p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-medium text-ink">Privacy, plainly</h2>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-muted">
              <li>Briefs, drafts, and email history are scoped to your account on the server.</li>
              <li>Client messages are analysed locally in your browser by the rule engine.</li>
              <li>API keys live only in server environment variables, never in the browser.</li>
            </ul>
          </section>

          <section className="interactive-card rounded-[22px] border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-medium text-ink">Version &amp; Help</h2>
              </div>
              <span className="rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent-strong">
                {CURRENT_VERSION}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Review all recent additions and version changes, or open the step-by-step guide for signing in and Gmail App Passwords.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to="/whats-new" className="btn btn-secondary btn-sm">
                <Sparkles className="h-3.5 w-3.5" /> What&apos;s New
              </Link>
              <button
                type="button"
                onClick={() => openHelpGuide('overview')}
                className="btn btn-ghost btn-sm"
              >
                <HelpCircle className="h-3.5 w-3.5" /> App &amp; Login Guide
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
