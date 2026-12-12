import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileSignature,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDeleteModal, DropdownSelect, EmptyState, Field, FormError, PageHeading, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, relativeTime } from '../lib/format';
import type { ApprovalRecordView, BriefRecord } from '../lib/records';
import { useToast } from '../lib/toast';
import { copyTextToClipboard } from '../utils/clipboard';

const KIND_LABELS: Record<ApprovalRecordView['kind'], string> = {
  brief: 'Project Brief',
  quotation: 'Quotation',
  scope_change: 'Scope Change',
};

export function Approvals() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [params] = useSearchParams();

  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRecordView[]>([]);
  const [loading, setLoading] = useState(true);

  const [briefId, setBriefId] = useState(params.get('brief') ?? '');
  const [kind, setKind] = useState<ApprovalRecordView['kind']>(() => {
    const k = params.get('kind');
    return k === 'quotation' || k === 'scope_change' ? k : 'brief';
  });
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [quotationAmount, setQuotationAmount] = useState('');
  const [itemsText, setItemsText] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [sendInvite, setSendInvite] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApprovalRecordView | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    Promise.all([
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<{ approvals: ApprovalRecordView[] }>('/approvals'),
    ])
      .then(([bData, aData]) => {
        setBriefs(bData.briefs);
        setApprovals(aData.approvals);
        const initialId = params.get('brief') || bData.briefs[0]?.id || '';
        setBriefId(initialId);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user, params]);

  const selectedBrief = useMemo(
    () => briefs.find((b) => b.id === briefId) ?? null,
    [briefs, briefId],
  );

  useEffect(() => {
    if (!selectedBrief) return;
    setTitle(`${selectedBrief.title} — ${KIND_LABELS[kind]}`);
    const confirmedItems = (selectedBrief.deliverables.length > 0
      ? selectedBrief.deliverables.map((d) => d.name)
      : selectedBrief.analysis?.confirmed.map((c) => c.title) ?? []
    ).join('\n');
    setItemsText(confirmedItems);
    setSummary(
      selectedBrief.briefSections
        .slice(0, 3)
        .map((s) => `${s.title}: ${(s.items ?? []).join('; ')}`)
        .join('\n'),
    );
    const budgetItem = selectedBrief.analysis?.confirmed.find((c) => c.category === 'Budget');
    if (kind === 'quotation' && budgetItem && !quotationAmount) {
      setQuotationAmount(budgetItem.quote);
    }
  }, [selectedBrief, kind]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const items = itemsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!summary.trim() && items.length === 0) {
      setFormError('Include a scope summary or at least one deliverable item for sign-off.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ approval: ApprovalRecordView; inviteError: string | null }>('/approvals', {
        method: 'POST',
        body: JSON.stringify({
          briefId: selectedBrief?.id ?? '',
          projectTitle: selectedBrief?.title ?? title,
          kind,
          title,
          summary,
          quotationAmount,
          items,
          clientName,
          clientEmail,
          sendInvite,
        }),
      });
      setApprovals((prev) => [res.approval, ...prev]);
      notify('Digital sign-off link created.', 'success');
      if (res.inviteError) notify(res.inviteError, 'info');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create sign-off request.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyLink = async (approval: ApprovalRecordView) => {
    if (!approval.shareUrl) return;
    if (await copyTextToClipboard(approval.shareUrl)) {
      setCopiedId(approval.id);
      notify('Client sign-off link copied.', 'success');
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const removeApproval = (approval: ApprovalRecordView) => {
    setDeleteTarget(approval);
  };

  const confirmDeleteApproval = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/approvals/${deleteTarget.id}`, { method: 'DELETE' });
      setApprovals((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      notify('Sign-off record removed.');
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete sign-off record.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeading
          eyebrow="Digital Sign-Offs"
          title="Recorded client approvals with timestamps and version history."
          description="Sign in to generate tamper-evident approval links for project briefs, quotations, and scope changes."
        />
        <EmptyState
          icon={<FileSignature className="h-5 w-5" />}
          title="Sign in to create client sign-off links"
          description="Every client approval records the exact document snapshot hash, signer name, ISO timestamp, and version audit trail."
          action={
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Digital Sign-Offs & Agreements"
        title="Recorded approvals for briefs, quotes, and scope changes."
        description="Lock in mutual agreement with shareable client sign-off links, SHA-256 document snapshots, timestamps, and full version audit logs."
      />

      {loading ? (
        <div className="skeleton h-64 rounded-[22px]" />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-accent" />
              <h2 className="text-lg text-ink">New sign-off request</h2>
            </div>
            <p className="mt-1 text-xs text-muted">
              Snapshots the current version and generates a unique link your client can approve without needing an account.
            </p>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5" noValidate>
              <FormError message={formError} />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="apr-brief" className="label">
                    Project
                  </label>
                  <DropdownSelect
                    id="apr-brief"
                    value={briefId}
                    onChange={setBriefId}
                    size="sm"
                    options={
                      briefs.length === 0
                        ? [{ value: '', label: 'Standalone agreement', description: 'Not tied to a saved brief' }]
                        : briefs.map((b) => ({
                            value: b.id,
                            label: b.title,
                            badge: `${b.deliverables.length} items`,
                          }))
                    }
                  />
                </div>

                <div>
                  <label htmlFor="apr-kind" className="label">
                    Document type
                  </label>
                  <DropdownSelect<ApprovalRecordView['kind']>
                    id="apr-kind"
                    value={kind}
                    onChange={setKind}
                    size="sm"
                    options={[
                      { value: 'brief', label: 'Project Brief', description: 'Baseline requirements & scope' },
                      { value: 'quotation', label: 'Quotation', description: 'Commercial estimate & pricing' },
                      { value: 'scope_change', label: 'Scope Change', description: 'Mid-project amendment' },
                    ]}
                  />
                </div>
              </div>

              <Field label="Agreement title" required>
                {(id) => (
                  <input
                    id={id}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="E-commerce Website — Project Brief"
                    className="input text-xs"
                  />
                )}
              </Field>

              {kind === 'quotation' && (
                <Field label="Quotation amount">
                  {(id) => (
                    <input
                      id={id}
                      value={quotationAmount}
                      onChange={(e) => setQuotationAmount(e.target.value)}
                      placeholder="$5,000 USD (50% kickoff / 50% launch)"
                      className="input text-xs"
                    />
                  )}
                </Field>
              )}

              <Field label="Agreed scope / deliverables (one per line)">
                {(id) => (
                  <textarea
                    id={id}
                    rows={4}
                    value={itemsText}
                    onChange={(e) => setItemsText(e.target.value)}
                    placeholder="Product catalog pages&#10;Stripe payment integration"
                    className="textarea text-xs"
                  />
                )}
              </Field>

              <Field label="Summary & terms">
                {(id) => (
                  <textarea
                    id={id}
                    rows={3}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Summary of timeline, revisions, and responsibilities..."
                    className="textarea text-xs"
                  />
                )}
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Client name">
                  {(id) => (
                    <input
                      id={id}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="input text-xs"
                    />
                  )}
                </Field>
                <Field label="Client email (for reminders / invite)">
                  {(id) => (
                    <input
                      id={id}
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="alex@company.com"
                      className="input text-xs"
                    />
                  )}
                </Field>
              </div>

              {clientEmail.trim() && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={sendInvite}
                    onChange={(e) => setSendInvite(e.target.checked)}
                    className="h-4 w-4 rounded border-linestrong accent-[var(--accent-strong)]"
                  />
                  Email sign-off invitation to client immediately
                </label>
              )}

              <button type="submit" disabled={submitting} className="btn btn-primary w-full">
                {submitting ? <Spinner /> : <FileSignature className="h-4 w-4" />}
                Generate sign-off agreement
              </button>
            </form>
          </section>

          <div className="space-y-4 lg:col-span-7">
            {approvals.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title="No digital agreements recorded yet"
                description="Create a sign-off request on the left to send a brief, quotation, or scope change for client acknowledgement."
              />
            ) : (
              approvals.map((app) => {
                const isApproved = app.status === 'approved';
                const isChanges = app.status === 'changes_requested';
                const portalPath = app.shareUrl ? new URL(app.shareUrl).pathname : '';
                return (
                  <article key={app.id} className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="chip chip-accent !py-0.5 !text-[10px]">{KIND_LABELS[app.kind]}</span>
                          <span className="font-mono text-[11px] font-semibold text-accent-strong">{app.version}</span>
                          <span
                            className={`chip !py-0.5 !text-[10px] ${
                              isApproved ? 'chip-ok' : isChanges ? 'chip-alert' : 'chip-warn'
                            }`}
                          >
                            {isApproved ? 'Digitally approved' : isChanges ? 'Changes requested' : 'Pending client sign-off'}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-medium text-ink">{app.title}</h3>
                        <p className="mt-0.5 text-xs text-muted">
                          {app.projectTitle}
                          {app.quotationAmount ? ` · ${app.quotationAmount}` : ''}
                          {app.clientEmail ? ` · Client: ${app.clientEmail}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {app.shareUrl && (
                          <>
                            <button type="button" onClick={() => copyLink(app)} className="btn btn-secondary btn-sm">
                              {copiedId === app.id ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedId === app.id ? 'Copied' : 'Copy link'}
                            </button>
                            <Link to={portalPath} className="btn btn-primary btn-sm">
                              <ExternalLink className="h-3.5 w-3.5" /> Open portal
                            </Link>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => removeApproval(app)}
                          aria-label={`Delete ${app.title}`}
                          className="icon-btn h-8 w-8 hover:!text-alert"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {isApproved && app.signedByName && (
                      <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2.5 text-xs text-[color:var(--ok-ink)]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            Digitally acknowledged by {app.signedByName} on {formatDate(app.signedAt)}
                          </p>
                          {app.clientComment && <p className="mt-0.5 italic">“{app.clientComment}”</p>}
                        </div>
                      </div>
                    )}

                    {isChanges && app.clientComment && (
                      <div className="mt-3 rounded-xl border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-3.5 py-2.5 text-xs text-[color:var(--alert-ink)]">
                        <p className="font-semibold">Requested changes ({app.signedByName}):</p>
                        <p className="mt-0.5">{app.clientComment}</p>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
                      <span className="font-mono">Snapshot SHA-256: {app.snapshotHash.slice(0, 16)}…</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Updated {relativeTime(app.updatedAt)}
                      </span>
                    </div>

                    <details className="mt-3 rounded-xl border border-line bg-surface2/55 px-3.5 py-2">
                      <summary className="cursor-pointer text-[11px] font-medium text-muted hover:text-ink">
                        Version &amp; audit trail ({app.events.length} event{app.events.length === 1 ? '' : 's'})
                      </summary>
                      <ol className="mt-2.5 space-y-1.5 border-l border-line pl-3 text-[11px]">
                        {app.events.map((ev) => (
                          <li key={ev.id} className="text-muted">
                            <span className="font-mono text-[10px] text-accent-strong">{ev.version}</span> ·{' '}
                            <span className="font-medium text-ink">{ev.actor}</span> — {ev.note}{' '}
                            <span className="text-[10px] text-faint">({formatDate(ev.timestamp)})</span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteApproval}
        title="Delete sign-off record?"
        description="This permanently removes the sign-off request and its audit trail."
        itemName={deleteTarget?.title}
        consequence="Any shared client portal link for this sign-off will stop working. This cannot be undone."
        confirmLabel="Delete sign-off"
        cancelLabel="Keep record"
        busy={deleting}
      />
    </div>
  );
}
