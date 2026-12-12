import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Github,
  Globe,
  KeyRound,
  Linkedin,
  LockKeyhole,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BusinessCard } from '../components/BusinessCard';
import { Field, FormError, PageHeading, ProfileAvatar, Spinner } from '../components/ui';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { useToast } from '../lib/toast';

export function Profile() {
  const {
    user,
    logout,
    updateProfile,
    changePassword,
    setTwoFactor,
    requestAccountDeletion,
    confirmAccountDeletion,
  } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [github, setGithub] = useState(user?.github ?? '');
  const [linkedin, setLinkedin] = useState(user?.linkedin ?? '');
  const [portfolio, setPortfolio] = useState(user?.portfolio ?? '');
  const [portfolioName, setPortfolioName] = useState(user?.portfolioName ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);

  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);

  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'verify'>('idle');
  const [deleteChallenge, setDeleteChallenge] = useState<{ token: string; emailHint: string } | null>(null);
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSending, setDeleteSending] = useState(false);
  const [deleteConfirming, setDeleteConfirming] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setEmail(user.email ?? '');
    setPhone(user.phone ?? '');
    setGithub(user.github ?? '');
    setLinkedin(user.linkedin ?? '');
    setPortfolio(user.portfolio ?? '');
    setPortfolioName(user.portfolioName ?? '');
  }, [user]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    if (!name.trim() || !email.trim()) {
      setProfileError('Name and email address are required.');
      return;
    }
    setProfileSaving(true);
    try {
      const updated = await updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        github: github.trim(),
        linkedin: linkedin.trim(),
        portfolio: portfolio.trim(),
        portfolioName: portfolioName.trim(),
      });
      setPhone(updated.phone);
      setGithub(updated.github);
      setLinkedin(updated.linkedin);
      setPortfolio(updated.portfolio);
      setPortfolioName(updated.portfolioName);
      notify('Profile and business card updated.', 'success');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update your profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwError(null);
    setPwSaved(false);
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password needs at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSaved(true);
      setPwOpen(false);
      notify('Your password has been updated.', 'success');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not change your password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleToggleTwoFactor = async () => {
    if (!user || twoFactorSaving) return;
    setTwoFactorError(null);
    setTwoFactorSaving(true);
    try {
      const next = !user.twoFactorEnabled;
      await setTwoFactor(next);
      notify(
        next ? 'Two-factor email authentication enabled.' : 'Two-factor email authentication disabled.',
        'success',
      );
    } catch (err) {
      setTwoFactorError(err instanceof Error ? err.message : 'Could not update two-factor authentication.');
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const handleSendDeleteCode = async () => {
    setDeleteError(null);
    setDeleteSending(true);
    try {
      const challenge = await requestAccountDeletion();
      setDeleteChallenge({ token: challenge.challengeToken, emailHint: challenge.emailHint });
      setDeleteCode('');
      setDeleteStep('verify');
      notify(`One-time deletion code sent to ${challenge.emailHint}.`, 'info');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not send account deletion code.');
    } finally {
      setDeleteSending(false);
    }
  };

  const handleConfirmDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!deleteChallenge) return;
    setDeleteError(null);
    const cleaned = deleteCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      setDeleteError('Enter the 6-digit verification code from your email.');
      return;
    }
    setDeleteConfirming(true);
    try {
      await confirmAccountDeletion(deleteChallenge.token, cleaned);
      notify('Your account has been permanently deleted.', 'info');
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not verify deletion code.');
    } finally {
      setDeleteConfirming(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    notify('Signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Profile & account"
        title="Your details & business card."
        description="Update your contact information, share a downloadable QR business card with clients, and manage account security."
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-3.5">
              <ProfileAvatar name={name.trim() || user?.name} size="lg" bordered />
              <div>
                <div className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-accent" />
                  <h2 className="text-lg text-ink">Profile details</h2>
                </div>
                <p className="text-xs text-muted">Member since {formatDate(user?.createdAt)}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-3.5" noValidate>
            <FormError message={profileError} />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" required>
                {(id, describedBy) => (
                  <input
                    id={id}
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-describedby={describedBy}
                    placeholder="Jordan Ellis"
                    className="input"
                  />
                )}
              </Field>
              <Field label="Email address" required>
                {(id, describedBy) => (
                  <input
                    id={id}
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-describedby={describedBy}
                    placeholder="jordan@studio.com"
                    className="input"
                  />
                )}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Portfolio website (adds QR code to card)">
                {(id, describedBy) => (
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                    <input
                      id={id}
                      type="url"
                      value={portfolio}
                      onChange={(event) => setPortfolio(event.target.value)}
                      aria-describedby={describedBy}
                      placeholder="https://yourportfolio.com"
                      className="input !pl-9"
                    />
                  </div>
                )}
              </Field>
              <Field label="Portfolio website name (optional)">
                {(id, describedBy) => (
                  <input
                    id={id}
                    type="text"
                    maxLength={80}
                    value={portfolioName}
                    onChange={(event) => setPortfolioName(event.target.value)}
                    aria-describedby={describedBy}
                    placeholder="My Design Portfolio"
                    className="input"
                  />
                )}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Phone number">
                {(id, describedBy) => (
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                    <input
                      id={id}
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      aria-describedby={describedBy}
                      placeholder="+1 (555) 234-5678"
                      className="input !pl-9"
                    />
                  </div>
                )}
              </Field>
              <Field label="GitHub">
                {(id, describedBy) => (
                  <div className="relative">
                    <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                    <input
                      id={id}
                      type="text"
                      value={github}
                      onChange={(event) => setGithub(event.target.value)}
                      aria-describedby={describedBy}
                      placeholder="username or github.com/..."
                      className="input !pl-9"
                    />
                  </div>
                )}
              </Field>
            </div>

            <Field label="LinkedIn">
              {(id, describedBy) => (
                <div className="relative">
                  <Linkedin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                  <input
                    id={id}
                    type="text"
                    value={linkedin}
                    onChange={(event) => setLinkedin(event.target.value)}
                    aria-describedby={describedBy}
                    placeholder="linkedin.com/in/..."
                    className="input !pl-9"
                  />
                </div>
              )}
            </Field>

            <button type="submit" disabled={profileSaving} className="btn btn-primary btn-sm w-full sm:w-auto">
              {profileSaving ? (
                <>
                  <Spinner /> Saving profile…
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" /> Save profile
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Shareable business card</h3>
            <BusinessCard
              user={{
                name: name.trim() || user?.name || 'BriefReady User',
                email: email.trim() || user?.email || '',
                phone: phone.trim(),
                github: github.trim(),
                linkedin: linkedin.trim(),
                portfolio: portfolio.trim(),
                portfolioName: portfolioName.trim(),
              }}
            />
          </div>
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section className="interactive-card reveal reveal-2 rounded-[22px] border border-line bg-surface p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-accent" />
              <h2 className="text-lg text-ink">Account &amp; security</h2>
            </div>

            <div className="mt-3 rounded-xl border border-line bg-surface2 p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-ink">Password</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Update your sign-in password anytime. Other open sessions will be signed out.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPwOpen((prev) => !prev);
                    setPwError(null);
                    setPwSaved(false);
                  }}
                  aria-expanded={pwOpen}
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  <LockKeyhole className="h-3.5 w-3.5" />
                  {pwOpen ? 'Cancel' : 'Change password'}
                </button>
              </div>

              {pwSaved && !pwOpen && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[color:var(--ok-ink)]">
                  <Check className="h-3.5 w-3.5" /> Password changed successfully.
                </p>
              )}

              {pwOpen && (
                <form onSubmit={handleChangePassword} className="mt-3.5 space-y-3 border-t border-line pt-3.5" noValidate>
                  <FormError message={pwError} />

                  <Field label="Current password" required>
                    {(id, describedBy) => (
                      <div className="relative">
                        <input
                          id={id}
                          type={showCurrentPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          aria-describedby={describedBy}
                          placeholder="Enter current password"
                          className="input !pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPw((v) => !v)}
                          aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-faint hover:text-ink"
                        >
                          {showCurrentPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                  </Field>

                  <Field label="New password" hint="Minimum 8 characters." required>
                    {(id, describedBy) => (
                      <div className="relative">
                        <input
                          id={id}
                          type={showNewPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          aria-describedby={describedBy}
                          placeholder="At least 8 characters"
                          className="input !pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((v) => !v)}
                          aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-faint hover:text-ink"
                        >
                          {showNewPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                  </Field>

                  <Field label="Confirm new password" required>
                    {(id, describedBy) => (
                      <input
                        id={id}
                        type={showNewPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        aria-describedby={describedBy}
                        placeholder="Re-enter new password"
                        className="input"
                      />
                    )}
                  </Field>

                  <button type="submit" disabled={pwSaving} className="btn btn-primary btn-sm w-full">
                    {pwSaving ? (
                      <>
                        <Spinner /> Updating password…
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" /> Save new password
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-line bg-surface2 p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-ink">Two-factor email authentication</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Optional extra security. Sends a 6-digit code to your email whenever you sign in.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(user?.twoFactorEnabled)}
                  onClick={handleToggleTwoFactor}
                  disabled={twoFactorSaving}
                  className={`btn btn-sm shrink-0 ${
                    user?.twoFactorEnabled ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  {twoFactorSaving ? (
                    <Spinner />
                  ) : user?.twoFactorEnabled ? (
                    'Enabled'
                  ) : (
                    'Enable 2FA'
                  )}
                </button>
              </div>
              {twoFactorError && (
                <p className="mt-2 text-[11px] text-[color:var(--bad-ink)]">
                  {twoFactorError}{' '}
                  <Link to="/settings#email-delivery" className="font-medium underline">
                    Email delivery
                  </Link>
                </p>
              )}
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3 py-2.5 text-[11px] leading-relaxed text-[color:var(--ok-ink)]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Your password is hashed with scrypt on the server. Sessions are httpOnly cookies — never localStorage.
            </div>

            <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm mt-4 w-full">
              <LogOut className="h-3.5 w-3.5" /> Sign out of BriefReady
            </button>
          </section>

          <section className="interactive-card reveal reveal-3 rounded-[22px] border border-[color:var(--bad-line)] bg-surface p-5">
            <div className="flex items-center gap-2 text-[color:var(--bad-ink)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <h2 className="text-lg">Delete account</h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Permanently erase your account, saved briefs, and sent email history. Protected by a 2-step email verification code.
            </p>

            {deleteError && (
              <div className="mt-3 rounded-xl border border-[color:var(--bad-line)] bg-[color:var(--bad-bg)] px-3 py-2 text-xs text-[color:var(--bad-ink)]">
                {deleteError}{' '}
                {deleteError.toLowerCase().includes('email delivery') && (
                  <Link to="/settings#email-delivery" className="font-medium underline">
                    Configure email delivery
                  </Link>
                )}
              </div>
            )}

            {deleteStep === 'idle' && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteStep('confirm');
                }}
                className="btn btn-sm mt-4 w-full border border-[color:var(--bad-line)] bg-[color:var(--bad-bg)] text-[color:var(--bad-ink)] hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete account
              </button>
            )}

            {deleteStep === 'confirm' && (
              <div className="mt-4 space-y-3 rounded-xl border border-[color:var(--bad-line)] bg-surface2 p-3.5">
                <p className="text-xs font-medium text-ink">Step 1 of 2: Send verification code</p>
                <p className="text-[11px] leading-relaxed text-muted">
                  We will send a 6-digit one-time code to <span className="font-medium text-ink">{user?.email}</span> to confirm permanent account deletion.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSendDeleteCode}
                    disabled={deleteSending}
                    className="btn btn-sm flex-1 border border-[color:var(--bad-line)] bg-[color:var(--bad-bg)] text-[color:var(--bad-ink)]"
                  >
                    {deleteSending ? (
                      <>
                        <Spinner /> Sending code…
                      </>
                    ) : (
                      <>
                        <Mail className="h-3.5 w-3.5" /> Send deletion code
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteStep('idle');
                      setDeleteError(null);
                    }}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {deleteStep === 'verify' && deleteChallenge && (
              <form
                onSubmit={handleConfirmDeleteAccount}
                className="mt-4 space-y-3 rounded-xl border border-[color:var(--bad-line)] bg-surface2 p-3.5"
                noValidate
              >
                <p className="text-xs font-medium text-ink">Step 2 of 2: Enter one-time code</p>
                <p className="text-[11px] leading-relaxed text-muted">
                  Enter the 6-digit code sent to <span className="font-medium text-ink">{deleteChallenge.emailHint}</span>.
                </p>

                <Field label="6-digit deletion code" required>
                  {(id, describedBy) => (
                    <input
                      id={id}
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      autoFocus
                      value={deleteCode}
                      onChange={(event) => setDeleteCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      aria-describedby={describedBy}
                      placeholder="000000"
                      className="input text-center font-mono text-base tracking-[0.35em]"
                    />
                  )}
                </Field>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={deleteConfirming}
                    className="btn btn-sm flex-1 border border-[color:var(--bad-line)] bg-[color:var(--bad-bg)] font-semibold text-[color:var(--bad-ink)]"
                  >
                    {deleteConfirming ? (
                      <>
                        <Spinner /> Deleting…
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-3.5 w-3.5" /> Permanently delete
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleSendDeleteCode}
                    disabled={deleteSending}
                    className="btn btn-secondary btn-sm"
                    title="Resend one-time code"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${deleteSending ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteStep('idle');
                      setDeleteChallenge(null);
                      setDeleteCode('');
                      setDeleteError(null);
                    }}
                    className="btn btn-secondary btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
