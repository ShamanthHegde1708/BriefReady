import { LogOut, Mail, Palette, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppearanceControls, AppearancePreview } from '../components/AppearanceStudio';
import { EmailDeliverySetup } from '../components/EmailDeliverySetup';
import { PageHeading } from '../components/ui';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { useToast } from '../lib/toast';
import { ThemeToggle } from '../components/ThemeToggle';

export function Settings() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    notify('Signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Settings & themes"
        title="Make it yours."
        description="Appearance, account, and delivery settings. Appearance is stored on this device so it applies the moment the page loads."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-[22px] border border-line bg-surface p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-accent" />
            <h2 className="text-lg text-ink">Appearance studio</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Light, dark, and system modes. Interface, heading, and document fonts. Size, density, and a pastel accent
            palette — all applied instantly.
          </p>
          <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div>
              <AppearancePreview />
              <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-surface2 px-3 py-2">
                <span className="text-[11px] text-muted">Quick theme</span>
                <ThemeToggle compact />
              </div>
            </div>
            <AppearanceControls />
          </div>
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-[22px] border border-line bg-surface p-5">
            <h2 className="text-lg text-ink">Account</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-xs text-muted">Name</dt>
                <dd className="text-right text-[13px] font-medium text-ink">{user?.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-xs text-muted">Email</dt>
                <dd className="break-all text-right text-[13px] text-ink">{user?.email}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-xs text-muted">Member since</dt>
                <dd className="text-right text-[13px] text-ink">{formatDate(user?.createdAt)}</dd>
              </div>
            </dl>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3 py-2.5 text-[11px] leading-relaxed text-[color:var(--ok-ink)]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Your password is hashed with scrypt on the server. Sessions are httpOnly cookies — never localStorage.
            </div>
            <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm mt-4 w-full">
              <LogOut className="h-3.5 w-3.5" /> Sign out of BriefReady
            </button>
          </section>

          <section className="rounded-[22px] border border-line bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <Mail className="h-4 w-4 text-accent" />
              <h2 className="text-lg text-ink">Email delivery</h2>
            </div>
            <EmailDeliverySetup />
          </section>

          <section className="rounded-[22px] border border-line bg-surface2 p-5">
            <h2 className="text-sm font-medium text-ink">Privacy, plainly</h2>
            <ul className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-muted">
              <li>Briefs, drafts, and email history are scoped to your account on the server.</li>
              <li>Client messages are analysed locally in your browser by the rule engine.</li>
              <li>API keys live only in server environment variables, never in the browser.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
