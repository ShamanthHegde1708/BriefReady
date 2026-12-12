import { ArrowLeft, ArrowRight, Eye, EyeOff, HelpCircle, LockKeyhole, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { openHelpGuide } from '../components/HelpGuideModal';
import { Field, FormError, Spinner } from '../components/ui';
import { useAuth } from '../lib/auth';

export function Login() {
  const { user, loading, login, verifyTwoFactor, resendTwoFactor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [challenge, setChallenge] = useState<{ token: string; emailHint: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setResendNotice(null);
    if (!email.trim() || !password) {
      setError('Enter your email address and password to continue.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password, remember);
      if (result.requiresTwoFactor) {
        setChallenge({ token: result.challengeToken, emailHint: result.emailHint });
        setOtpCode('');
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign you in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (!challenge) return;
    setError(null);
    const cleaned = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyTwoFactor(challenge.token, cleaned);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify the code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challenge || resending) return;
    setError(null);
    setResendNotice(null);
    setResending(true);
    try {
      const res = await resendTwoFactor(challenge.token);
      setResendNotice(`Sent a fresh 6-digit code to ${res.emailHint}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      variant="login"
      eyebrow="Welcome back"
      title="Let's pick up where clarity left off."
      subtitle="Sign in to your briefs, your client conversations, and the questions still waiting for answers."
      statement="Good work starts with a clear understanding. Your workspace remembers what you were working on."
      footer={
        <span>
          New to BriefReady?{' '}
          <Link to="/register" className="link">
            Create an account
          </Link>
        </span>
      }
    >
      {challenge ? (
        <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
          <div className="flex items-start gap-3 rounded-xl border border-line bg-surface2 p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-muted">
              <p className="font-medium text-ink">Two-factor verification required</p>
              <p className="mt-0.5">
                We sent a 6-digit security code to <span className="font-medium text-ink">{challenge.emailHint}</span>.
                It expires in 10 minutes.
              </p>
            </div>
          </div>

          <FormError message={error} />

          {resendNotice && (
            <div className="rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2.5 text-xs text-[color:var(--ok-ink)]">
              {resendNotice}
            </div>
          )}

          <Field label="6-digit email code" required>
            {(id, describedBy) => (
              <input
                id={id}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={otpCode}
                onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-describedby={describedBy}
                placeholder="000000"
                className={`input text-center font-mono text-lg tracking-[0.35em] ${error ? 'input-error' : ''}`}
              />
            )}
          </Field>

          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            {submitting ? (
              <>
                <Spinner /> Verifying code…
              </>
            ) : (
              <>
                Verify and sign in <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setChallenge(null);
                setOtpCode('');
                setError(null);
                setResendNotice(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resending ? 'Sending…' : 'Resend code'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormError message={error} />

          <Field label="Email address" required>
            {(id, describedBy) => (
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                <input
                  id={id}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-describedby={describedBy}
                  placeholder="you@studio.com"
                  className={`input !pl-9 ${error && !email.trim() ? 'input-error' : ''}`}
                />
              </div>
            )}
          </Field>

          <Field label="Password" required>
            {(id, describedBy) => (
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                <input
                  id={id}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={describedBy}
                  placeholder="Your password"
                  className={`input !pl-9 !pr-11 ${error ? 'input-error' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-faint hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            )}
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-accent-strong hover:underline">
              Forgot password?
            </Link>
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary mt-2 w-full">
            {submitting ? (
              <>
                <Spinner /> Signing in…
              </>
            ) : (
              <>
                Sign in <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface2 px-4 py-3">
        <p className="text-xs leading-relaxed text-muted">
          Just looking around?{' '}
          <Link to="/workspace?demo=1" className="font-medium text-ink underline decoration-[color:var(--accent-line)] underline-offset-2">
            Explore the demo workspace
          </Link>{' '}
          without an account.
        </p>
        <button
          type="button"
          onClick={() => openHelpGuide('login')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong hover:underline"
        >
          <HelpCircle className="h-3.5 w-3.5" /> Sign-in help
        </button>
      </div>
    </AuthLayout>
  );
}
