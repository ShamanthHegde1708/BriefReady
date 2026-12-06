import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Field, FormError, Spinner } from '../components/ui';
import { api } from '../lib/api';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const data = await api<{ message?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(data.message || 'If that address has an account, a reset link is on its way.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request a reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="recover"
      eyebrow="Password reset"
      title="Let's get you back in."
      subtitle="Enter the email address on your account and we will send a secure link that expires in one hour."
      statement="If the email service is not configured yet, BriefReady will say so honestly rather than pretend an email went out."
      footer={
        <Link to="/login" className="link inline-flex items-center gap-1">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      }
    >
      {message ? (
        <div className="rounded-2xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-5">
          <CheckCircle2 className="h-6 w-6 text-ok" />
          <h2 className="mt-3 text-lg text-ink">Check your inbox</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{message}</p>
          <Link to="/login" className="btn btn-secondary btn-sm mt-5">
            Return to sign in
          </Link>
        </div>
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
                  className="input !pl-9"
                />
              </div>
            )}
          </Field>
          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            {submitting ? (
              <>
                <Spinner /> Sending link…
              </>
            ) : (
              <>
                Send reset link <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError('This reset link is missing its token. Request a new one from the sign-in page.');
      return;
    }
    if (password.length < 8) {
      setError('Your password needs at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="recover"
      eyebrow="Choose a new password"
      title={done ? 'You are all set.' : 'A fresh start.'}
      subtitle={
        done
          ? 'Your password has been updated. Sign in with your new credentials to continue.'
          : 'Pick something you have not used elsewhere. At least 8 characters.'
      }
      statement="Password resets are single-use and expire quickly, so an old link cannot be replayed."
      footer={
        <Link to="/login" className="link">
          Return to sign in
        </Link>
      }
    >
      {done ? (
        <div className="rounded-2xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-5">
          <CheckCircle2 className="h-6 w-6 text-ok" />
          <p className="mt-2 text-sm text-muted">Your password was updated securely.</p>
          <Link to="/login" className="btn btn-primary btn-sm mt-4">
            Sign in <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormError message={error} />
          <Field label="New password" required>
            {(id, describedBy) => (
              <input
                id={id}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby={describedBy}
                className="input"
              />
            )}
          </Field>
          <Field label="Confirm new password" required>
            {(id, describedBy) => (
              <input
                id={id}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                aria-describedby={describedBy}
                className="input"
              />
            )}
          </Field>
          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            {submitting ? (
              <>
                <Spinner /> Updating…
              </>
            ) : (
              'Update password'
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
