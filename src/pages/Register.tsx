import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Field, FormError, Spinner } from '../components/ui';
import { useAuth } from '../lib/auth';
import { measurePassword } from '../lib/password';

const STRENGTH_COLORS = ['var(--line)', 'var(--alert-dot)', 'var(--warn-dot)', 'var(--accent)', 'var(--ok-dot)'];

export function Register() {
  const { user, loading, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = measurePassword(password);

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Tell us your full name so clients know who the brief is from.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address, for example you@studio.com.');
      return;
    }
    if (password.length < 8) {
      setError('Your password needs at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match. Check both fields and try again.');
      return;
    }
    if (!accepted) {
      setError('Please accept the terms to create your account.');
      return;
    }

    setSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, acceptedTerms: accepted });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="register"
      eyebrow="Create your workspace"
      title="Your next great project starts here."
      subtitle="Set up a calm home for client requests, clear briefs, and the conversations that follow."
      statement="Your next great project starts here — with one honest question instead of one more assumption."
      footer={
        <span>
          Already have an account?{' '}
          <Link to="/login" className="link">
            Sign in instead
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError message={error} />

        <Field label="Full name" required>
          {(id, describedBy) => (
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
              <input
                id={id}
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-describedby={describedBy}
                placeholder="Jordan Ellis"
                className={`input !pl-9 ${error && name.trim().length < 2 ? 'input-error' : ''}`}
              />
            </div>
          )}
        </Field>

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
                className={`input !pl-9 ${error && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? 'input-error' : ''}`}
              />
            </div>
          )}
        </Field>

        <Field label="Password" required hint="Use 8 or more characters with a mix of letters, numbers, and symbols.">
          {(id, describedBy) => (
            <>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
                <input
                  id={id}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={describedBy}
                  placeholder="Create a password"
                  className={`input !pl-9 !pr-11 ${error && password.length < 8 ? 'input-error' : ''}`}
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

              {password.length > 0 && (
                <div className="mt-2.5">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 gap-1" aria-hidden="true">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className="h-1.5 flex-1 rounded-full transition-colors"
                          style={{ background: step <= strength.score ? STRENGTH_COLORS[strength.score] : 'var(--line)' }}
                        />
                      ))}
                    </div>
                    <span className="w-12 text-right text-[11px] font-medium text-muted" aria-live="polite">
                      {strength.label}
                    </span>
                  </div>
                  {strength.hints.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-faint">Add: {strength.hints.join(' · ')}</p>
                  )}
                </div>
              )}
            </>
          )}
        </Field>

        <Field label="Confirm password" required error={confirm && confirm !== password ? 'Passwords do not match yet.' : undefined}>
          {(id, describedBy) => (
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden="true" />
              <input
                id={id}
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                aria-describedby={describedBy}
                placeholder="Repeat your password"
                className={`input !pl-9 ${confirm && confirm !== password ? 'input-error' : ''}`}
              />
            </div>
          )}
        </Field>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface2 px-3.5 py-3 text-xs leading-relaxed text-muted">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-linestrong accent-[var(--accent-strong)]"
          />
          <span>
            I agree to use BriefReady responsibly and understand that only what my client actually wrote is
            treated as a confirmed requirement.
          </span>
        </label>

        <button type="submit" disabled={submitting} className="btn btn-primary w-full">
          {submitting ? (
            <>
              <Spinner /> Creating your account…
            </>
          ) : (
            <>
              Create account <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-faint">
          <Check className="h-3 w-3 text-ok" /> Passwords are hashed on the server. Nothing sensitive is stored in your browser.
        </p>
      </form>
    </AuthLayout>
  );
}
