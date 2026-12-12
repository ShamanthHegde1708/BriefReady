import { Check, ExternalLink, Eye, EyeOff, HelpCircle, Loader2, Mail, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { EmailConfigView, EmailStatus } from '../lib/records';
import { useToast } from '../lib/toast';
import { openHelpGuide } from './HelpGuideModal';
import { ConfirmDeleteModal, Field, FormError, Spinner } from './ui';

type PresetId = 'gmail' | 'outlook' | 'custom' | 'resend';

interface EmailDeliverySetupProps {
  onStatusChange?: (status: EmailStatus) => void;
  compact?: boolean;
}

const PRESETS: { id: PresetId; label: string; host?: string; port?: number; secure?: boolean }[] = [
  { id: 'gmail', label: 'Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
  { id: 'outlook', label: 'Outlook / 365', host: 'smtp.office365.com', port: 587, secure: false },
  { id: 'custom', label: 'Custom SMTP', host: '', port: 587, secure: false },
  { id: 'resend', label: 'Resend API' },
];

export function EmailDeliverySetup({ onStatusChange, compact = false }: EmailDeliverySetupProps) {
  const { user } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<EmailConfigView | null>(null);
  const [preset, setPreset] = useState<PresetId>('gmail');

  const [from, setFrom] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [resendApiKey, setResendApiKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);

  const hydrateFromView = (data: EmailConfigView) => {
    setView(data);
    onStatusChange?.(data.active);
    if (data.saved) {
      if (data.saved.provider === 'resend') {
        setPreset('resend');
        setFrom(data.saved.from);
      } else {
        const hostLower = data.saved.smtpHost.toLowerCase();
        if (hostLower.includes('gmail')) setPreset('gmail');
        else if (hostLower.includes('office365') || hostLower.includes('outlook')) setPreset('outlook');
        else setPreset('custom');
        setFrom(data.saved.from);
        setSmtpHost(data.saved.smtpHost);
        setSmtpPort(String(data.saved.smtpPort));
        setSmtpSecure(data.saved.smtpSecure);
        setSmtpUser(data.saved.smtpUser);
      }
    } else if (user) {
      const defaultFrom = user.name ? `${user.name} <${user.email}>` : user.email;
      setFrom(defaultFrom);
      setSmtpUser(user.email);
      if (user.email.toLowerCase().endsWith('@outlook.com') || user.email.toLowerCase().endsWith('@hotmail.com')) {
        setPreset('outlook');
        setSmtpHost('smtp.office365.com');
        setSmtpPort('587');
        setSmtpSecure(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    api<EmailConfigView>('/email/config')
      .then((data) => {
        if (!cancelled) hydrateFromView(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPreset = (next: PresetId) => {
    setPreset(next);
    setError(null);
    setTestMessage(null);
    const meta = PRESETS.find((item) => item.id === next);
    if (meta && meta.id !== 'resend') {
      if (meta.host !== undefined && (next !== 'custom' || smtpHost === 'smtp.gmail.com' || smtpHost === 'smtp.office365.com')) {
        setSmtpHost(meta.host);
      }
      if (meta.port !== undefined) setSmtpPort(String(meta.port));
      if (meta.secure !== undefined) setSmtpSecure(meta.secure);
    }
  };

  const buildPayload = () => {
    if (preset === 'resend') {
      return {
        provider: 'resend',
        from: from.trim(),
        resendApiKey: resendApiKey.trim(),
      };
    }
    return {
      provider: 'smtp',
      from: from.trim(),
      smtpHost: smtpHost.trim(),
      smtpPort: Number(smtpPort || 587),
      smtpSecure,
      smtpUser: smtpUser.trim(),
      smtpPass,
    };
  };

  const saveConfig = async (): Promise<boolean> => {
    setError(null);
    setTestMessage(null);
    setSaving(true);
    try {
      const data = await api<{ active: EmailStatus; saved: EmailConfigView['saved'] }>('/email/config', {
        method: 'PUT',
        body: JSON.stringify(buildPayload()),
      });
      setSmtpPass('');
      setResendApiKey('');
      setView((prev) =>
        prev
          ? { ...prev, active: data.active, saved: data.saved }
          : { active: data.active, saved: data.saved, serverFallback: { configured: false, provider: null, from: null } },
      );
      onStatusChange?.(data.active);
      notify('Email delivery settings saved.');
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save email settings.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveAndTest = async () => {
    setError(null);
    setTestMessage(null);
    const hasUnsavedInput =
      !view?.saved ||
      Boolean(smtpPass.trim()) ||
      Boolean(resendApiKey.trim()) ||
      from.trim() !== view.saved.from ||
      (preset !== 'resend' &&
        (smtpHost.trim() !== view.saved.smtpHost ||
          Number(smtpPort) !== view.saved.smtpPort ||
          smtpSecure !== view.saved.smtpSecure ||
          smtpUser.trim() !== view.saved.smtpUser));

    if (hasUnsavedInput) {
      const saved = await saveConfig();
      if (!saved) return;
    }

    setTesting(true);
    try {
      const result = await api<{ ok: boolean; message: string }>('/email/test', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setTestMessage(result.message);
      notify(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email delivery test failed.');
    } finally {
      setTesting(false);
    }
  };

  const disconnect = async () => {
    setError(null);
    setTestMessage(null);
    setDisconnecting(true);
    try {
      const data = await api<{ active: EmailStatus }>('/email/config', { method: 'DELETE' });
      setSmtpPass('');
      setResendApiKey('');
      setView((prev) => (prev ? { ...prev, active: data.active, saved: null } : null));
      onStatusChange?.(data.active);
      setConfirmDisconnectOpen(false);
      notify('Saved email settings removed.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove saved settings.');
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return <div className="skeleton h-32 rounded-xl" />;
  }

  const active = view?.active;
  const saved = view?.saved;
  const isResend = preset === 'resend';

  return (
    <div className="space-y-4">
      {active?.configured && (
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2.5 text-xs text-[color:var(--ok-ink)]">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 font-medium">
              <Check className="h-3.5 w-3.5 shrink-0" />
              Connected via {active.provider?.toUpperCase()} ({active.source === 'user' ? 'your account settings' : 'server .env'})
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] opacity-90">{active.from}</p>
          </div>
          {saved && (
            <button
              type="button"
              onClick={() => setConfirmDisconnectOpen(true)}
              disabled={disconnecting}
              className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--ok-line)] bg-surface/70 px-2 py-1 text-[11px] font-medium text-ink hover:border-linestrong"
            >
              {disconnecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              Disconnect
            </button>
          )}
        </div>
      )}

      <div>
        <p className="label">Provider</p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectPreset(item.id)}
              aria-pressed={preset === item.id}
              className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                preset === item.id
                  ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-accent-strong'
                  : 'border-line bg-surface2 text-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {preset === 'gmail' && (
        <div className="space-y-2 rounded-xl border border-line bg-surface2 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
          <p className="font-medium text-ink">How to get your 16-character Google App Password:</p>
          <ol className="list-decimal space-y-1 pl-4">
            <li>
              Open your{' '}
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-accent-strong hover:underline"
              >
                Google Security settings
              </a>{' '}
              and make sure <span className="font-medium text-ink">2-Step Verification</span> is turned ON (Google hides App Passwords until it is on).
            </li>
            <li>
              Open{' '}
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent-strong hover:underline"
              >
                Google App Passwords <ExternalLink className="h-3 w-3" />
              </a>{' '}
              (or search <span className="font-medium text-ink">App passwords</span> in the search bar at the top of your Google Account).
            </li>
            <li>
              Type <span className="font-mono text-ink">BriefReady</span> as the app name, click <span className="font-medium text-ink">Create</span>, and paste the 16-letter code below (spaces are okay).
            </li>
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[10px] text-faint">
            <p>
              Prefer not to use a Google App Password? Switch the provider above to <span className="font-medium text-ink">Resend API</span> or <span className="font-medium text-ink">Custom SMTP</span>.
            </p>
            <button
              type="button"
              onClick={() => openHelpGuide('app-password')}
              className="inline-flex items-center gap-1 font-medium text-accent-strong hover:underline"
            >
              <HelpCircle className="h-3 w-3" /> Visual guide
            </button>
          </div>
        </div>
      )}

      {preset === 'outlook' && (
        <p className="rounded-xl border border-line bg-surface2 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
          Uses <span className="font-mono text-ink">smtp.office365.com</span> on port 587 (STARTTLS). If your account uses
          2-step verification, generate an app password in Microsoft Account security settings.
        </p>
      )}

      <FormError message={error} />

      {testMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2.5 text-xs text-[color:var(--ok-ink)]">
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{testMessage}</span>
        </div>
      )}

      <div className="space-y-3">
        <Field label="From address" required hint="Shown as the sender. Use your own email or Name <you@domain.com>.">
          {(id) => (
            <input
              id={id}
              type="text"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              placeholder="Your Name <you@gmail.com>"
              className="input !py-2 text-xs"
            />
          )}
        </Field>

        {isResend ? (
          <Field
            label="Resend API key"
            required={!saved?.hasResendKey}
            hint={saved?.hasResendKey ? 'A key is already saved on the server. Leave blank to keep it.' : 'Create one at resend.com/api-keys.'}
          >
            {(id) => (
              <div className="relative">
                <input
                  id={id}
                  type={showSecret ? 'text' : 'password'}
                  value={resendApiKey}
                  onChange={(event) => setResendApiKey(event.target.value)}
                  placeholder={saved?.hasResendKey ? '•••••••••••••••• (saved)' : 're_xxxxxxxxx'}
                  className="input !py-2 !pr-10 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-faint hover:text-ink"
                  aria-label={showSecret ? 'Hide API key' : 'Show API key'}
                >
                  {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}
          </Field>
        ) : (
          <>
            <div className={`grid gap-3 ${compact ? 'sm:grid-cols-3' : 'grid-cols-3'}`}>
              <div className="col-span-2">
                <Field label="SMTP host" required>
                  {(id) => (
                    <input
                      id={id}
                      type="text"
                      value={smtpHost}
                      onChange={(event) => setSmtpHost(event.target.value)}
                      placeholder="smtp.gmail.com"
                      className="input !py-2 font-mono text-xs"
                    />
                  )}
                </Field>
              </div>
              <Field label="Port" required>
                {(id) => (
                  <input
                    id={id}
                    type="number"
                    min={1}
                    max={65535}
                    value={smtpPort}
                    onChange={(event) => {
                      const val = event.target.value;
                      setSmtpPort(val);
                      if (val === '465') setSmtpSecure(true);
                      else if (val === '587') setSmtpSecure(false);
                    }}
                    className="input !py-2 font-mono text-xs"
                  />
                )}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="SMTP username" required>
                {(id) => (
                  <input
                    id={id}
                    type="text"
                    value={smtpUser}
                    onChange={(event) => {
                      const next = event.target.value;
                      setSmtpUser(next);
                      if (!from.trim() && next.includes('@')) {
                        setFrom(user?.name ? `${user.name} <${next}>` : next);
                      }
                    }}
                    placeholder="you@gmail.com"
                    className="input !py-2 text-xs"
                  />
                )}
              </Field>

              <Field
                label={preset === 'gmail' ? 'App Password' : 'SMTP password'}
                required={!saved?.hasSmtpPass}
                hint={
                  preset === 'gmail' && smtpPass.trim() && smtpPass.replace(/\s+/g, '').length !== 16
                    ? 'A Google App Password is 16 letters (this looks like a regular password and Gmail may reject it).'
                    : saved?.hasSmtpPass
                      ? 'Saved on server. Leave blank to keep.'
                      : undefined
                }
              >
                {(id) => (
                  <div className="relative">
                    <input
                      id={id}
                      type={showSecret ? 'text' : 'password'}
                      value={smtpPass}
                      onChange={(event) => setSmtpPass(event.target.value)}
                      placeholder={saved?.hasSmtpPass ? '•••••••••••• (saved)' : '16-char app password'}
                      className="input !py-2 !pr-10 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-faint hover:text-ink"
                      aria-label={showSecret ? 'Hide password' : 'Show password'}
                    >
                      {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}
              </Field>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={smtpSecure}
                onChange={(event) => setSmtpSecure(event.target.checked)}
                className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
              />
              Use SSL/TLS (typically port 465; leave unchecked for STARTTLS on port 587)
            </label>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" onClick={saveConfig} disabled={saving || testing} className="btn btn-primary btn-sm">
          {saving ? <Spinner /> : <Mail className="h-3.5 w-3.5" />}
          {saving ? 'Verifying…' : 'Verify & save settings'}
        </button>
        <button type="button" onClick={saveAndTest} disabled={saving || testing} className="btn btn-secondary btn-sm">
          {testing ? <Spinner /> : <Send className="h-3.5 w-3.5" />}
          {testing ? 'Sending test…' : 'Save & send test email'}
        </button>
      </div>

      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-faint">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
        Credentials are stored only on the BriefReady server and are never sent back to the browser.
      </p>

      <ConfirmDeleteModal
        open={confirmDisconnectOpen}
        onClose={() => setConfirmDisconnectOpen(false)}
        onConfirm={disconnect}
        title="Disconnect saved email delivery?"
        description="This removes your saved SMTP / Resend delivery credentials from BriefReady."
        itemName={saved ? `${saved.from || saved.provider} configuration` : 'Email delivery configuration'}
        consequence="Direct client email sending will revert to any server fallback until you reconnect."
        confirmLabel="Disconnect email"
        cancelLabel="Keep connected"
        busy={disconnecting}
      />
    </div>
  );
}
