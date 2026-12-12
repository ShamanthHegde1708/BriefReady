import { AlertCircle, CheckCircle2, FileSignature, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Wordmark } from '../components/Brand';
import { KineticHeading } from '../components/MotionPrimitives';
import { AnimatedCheck, Field, FormError, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { PublicApprovalView } from '../lib/records';

const KIND_LABELS: Record<PublicApprovalView['kind'], string> = {
  brief: 'Project Brief',
  quotation: 'Quotation',
  scope_change: 'Scope Change',
};

export function ClientSignOff() {
  const { token = '' } = useParams();
  const [approval, setApproval] = useState<PublicApprovalView | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [decision, setDecision] = useState<'approved' | 'changes_requested'>('approved');
  const [signedByName, setSignedByName] = useState('');
  const [signedByEmail, setSignedByEmail] = useState('');
  const [comment, setComment] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api<{ approval: PublicApprovalView }>(`/approvals/public/${encodeURIComponent(token)}`)
      .then((res) => {
        setApproval(res.approval);
        if (res.approval.clientName) setSignedByName(res.approval.clientName);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'This sign-off link is unavailable.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (signedByName.trim().length < 2) {
      setSubmitError('Please enter your full name to record your digital acknowledgement.');
      return;
    }
    if (decision === 'approved' && !agreed) {
      setSubmitError('Please check the digital acknowledgement box before approving.');
      return;
    }
    if (decision === 'changes_requested' && !comment.trim()) {
      setSubmitError('Please explain what changes are needed.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api<{
        approval: Pick<PublicApprovalView, 'status' | 'signedByName' | 'signedAt' | 'clientComment' | 'events'>;
      }>(`/approvals/public/${encodeURIComponent(token)}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          signedByName: signedByName.trim(),
          signedByEmail: signedByEmail.trim(),
          comment: comment.trim(),
        }),
      });
      setApproval((prev) => (prev ? { ...prev, ...res.approval } : prev));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not submit your response.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen px-4 py-6 sm:px-8">
      <div aria-hidden="true" className="app-ambient-bg pointer-events-none fixed inset-0 -z-10" />
      <header className="mx-auto flex max-w-3xl items-center justify-between pb-6">
        <Wordmark to="/" className="h-7" />
        <Link to="/" className="text-xs font-medium text-muted hover:text-ink">
          Powered by BriefReady
        </Link>
      </header>

      <main className="mx-auto max-w-3xl">
        {loading ? (
          <div className="skeleton h-80 rounded-[24px]" />
        ) : loadError || !approval ? (
          <div className="rounded-[24px] border border-line bg-surface p-8 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-alert" />
            <h1 className="mt-3 text-2xl text-ink">Sign-off link unavailable</h1>
            <p className="mt-2 text-sm text-muted">{loadError}</p>
          </div>
        ) : (
          <article className="interactive-card rounded-[24px] border border-line bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip chip-accent !py-0.5 !text-[10px]">{KIND_LABELS[approval.kind]}</span>
                  <span className="font-mono text-xs font-semibold text-accent-strong">{approval.version}</span>
                </div>
                <h1 className="mt-2 text-2xl text-ink sm:text-[1.9rem]">
                  <KineticHeading as="span" text={approval.title} triggerOnView={false} />
                </h1>
                <p className="mt-1 text-xs text-muted">
                  Prepared by <span className="font-medium text-ink">{approval.developerName}</span> · Created {formatDate(approval.createdAt)}
                </p>
              </div>
              {approval.quotationAmount && (
                <div className="rounded-xl border border-line bg-surface2 px-4 py-2 text-right">
                  <p className="text-[10px] uppercase tracking-wide text-faint">Quotation</p>
                  <p className="font-heading text-base font-semibold text-ink">{approval.quotationAmount}</p>
                </div>
              )}
            </div>

            {approval.items.length > 0 && (
              <div className="mt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-faint">Included deliverables &amp; scope</h2>
                <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {approval.items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 rounded-xl border border-line bg-surface2/55 px-3 py-2 text-xs text-ink">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {approval.summary && (
              <div className="mt-5 rounded-xl border border-line bg-surface2/60 p-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-faint">Summary &amp; terms</h2>
                <pre className="font-doc mt-2 whitespace-pre-wrap text-xs leading-relaxed text-ink">{approval.summary}</pre>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-ok" /> Integrity SHA-256: <span className="font-mono">{approval.snapshotHash.slice(0, 16)}</span>
              </span>
              <span>Version {approval.version}</span>
            </div>

            {approval.status === 'approved' ? (
              <div className="fade-in mt-6 rounded-2xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-5 text-[color:var(--ok-ink)]">
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ok-dot)] text-white">
                    <AnimatedCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="font-heading text-lg font-semibold">Digital acknowledgement recorded</p>
                    <p className="mt-1 text-xs">
                      Signed by <strong>{approval.signedByName}</strong> on {formatDate(approval.signedAt)} ({approval.version}).
                    </p>
                    {approval.clientComment && <p className="mt-2 text-xs italic">“{approval.clientComment}”</p>}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-line pt-6" noValidate>
                <div className="flex items-center gap-2">
                  <FileSignature className="h-4 w-4 text-accent" />
                  <h2 className="text-lg text-ink">Record your response</h2>
                </div>

                {approval.status === 'changes_requested' && (
                  <div className="rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] px-4 py-3 text-xs text-[color:var(--warn-ink)]">
                    Previous revision requested changes ({approval.signedByName}): “{approval.clientComment}”. You can submit an updated acknowledgement below.
                  </div>
                )}

                <FormError message={submitError} />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDecision('approved')}
                    className={`btn btn-sm ${decision === 'approved' ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    Approve &amp; sign off
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecision('changes_requested')}
                    className={`btn btn-sm ${decision === 'changes_requested' ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    Request changes
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Your full name (digital signature)" required>
                    {(id) => (
                      <input
                        id={id}
                        value={signedByName}
                        onChange={(e) => setSignedByName(e.target.value)}
                        placeholder="Alex Morgan"
                        className="input text-xs"
                      />
                    )}
                  </Field>
                  <Field label="Your email (optional)">
                    {(id) => (
                      <input
                        id={id}
                        type="email"
                        value={signedByEmail}
                        onChange={(e) => setSignedByEmail(e.target.value)}
                        placeholder="alex@company.com"
                        className="input text-xs"
                      />
                    )}
                  </Field>
                </div>

                <Field label={decision === 'changes_requested' ? 'What should be changed? (required)' : 'Note or comment (optional)'}>
                  {(id) => (
                    <textarea
                      id={id}
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={
                        decision === 'changes_requested'
                          ? 'Describe the adjustments needed before approving...'
                          : 'Looks good — excited to start!'
                      }
                      className="textarea text-xs"
                    />
                  )}
                </Field>

                {decision === 'approved' && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface2/60 p-3 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
                    />
                    <span>{approval.acknowledgementText}</span>
                  </label>
                )}

                <button type="submit" disabled={submitting} className="btn btn-primary w-full">
                  {submitting ? <Spinner /> : <FileSignature className="h-4 w-4" />}
                  {decision === 'approved' ? 'Record digital sign-off' : 'Submit change request'}
                </button>
              </form>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
