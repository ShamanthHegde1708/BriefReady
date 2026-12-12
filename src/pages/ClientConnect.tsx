import {
  AlertTriangle,
  BellRing,
  Check,
  Copy,
  Mail,
  Plus,
  Search,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmailComposer } from '../components/EmailComposer';
import { EmailDeliverySetup } from '../components/EmailDeliverySetup';
import { AutoRemindersPanel } from '../components/workspace/AutoRemindersPanel';
import { ConfirmDeleteModal, DropdownSelect, EmptyState, PageHeading } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { EMAIL_STATUS, formatDate, relativeTime } from '../lib/format';
import type { BriefRecord, EmailRecord, EmailStatus } from '../lib/records';
import { useToast } from '../lib/toast';

type Tab = 'all' | 'draft' | 'sent' | 'reminders';

export function ClientConnect() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();

  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>(() => (params.get('tab') === 'reminders' ? 'reminders' : 'all'));
  const [dueReminderCount, setDueReminderCount] = useState(0);
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [active, setActive] = useState<EmailRecord | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EmailRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);

  const load = () => {
    Promise.all([
      api<{ emails: EmailRecord[] }>('/emails'),
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<EmailStatus>('/email/status').catch(() => null),
    ])
      .then(([emailData, briefData, statusData]) => {
        setEmails(emailData.emails);
        setBriefs(briefData.briefs);
        setStatus(statusData);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    const draftId = params.get('draft');
    if (!draftId || emails.length === 0) return;
    const found = emails.find((email) => email.id === draftId);
    if (found) {
      setActive(found);
      setComposerOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, emails, setParams]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return emails
      .filter((email) => (tab === 'all' ? true : tab === 'draft' ? email.status !== 'sent' : email.status === 'sent'))
      .filter((email) => projectFilter === 'all' || email.projectTitle === projectFilter)
      .filter(
        (email) =>
          !term ||
          email.subject.toLowerCase().includes(term) ||
          email.to.toLowerCase().includes(term) ||
          email.body.toLowerCase().includes(term) ||
          email.projectTitle.toLowerCase().includes(term),
      );
  }, [emails, tab, search, projectFilter]);

  const projects = useMemo(
    () => Array.from(new Set(emails.map((email) => email.projectTitle).filter(Boolean))),
    [emails],
  );

  const activeBrief = active?.briefId ? briefs.find((brief) => brief.id === active.briefId) ?? null : null;

  const removeDraft = (email: EmailRecord) => {
    setDeleteTarget(email);
  };

  const confirmDeleteDraft = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/emails/${deleteTarget.id}`, { method: 'DELETE' });
      setEmails((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      notify('Draft deleted.');
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete the draft.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const duplicate = async (email: EmailRecord) => {
    try {
      const result = await api<{ email: EmailRecord }>('/emails', {
        method: 'POST',
        body: JSON.stringify({
          briefId: email.briefId,
          projectTitle: email.projectTitle,
          to: email.to,
          cc: email.cc,
          bcc: email.bcc,
          clientName: email.clientName,
          subject: `${email.subject} (copy)`,
          body: email.body,
          tone: email.tone,
          length: email.length,
          attachBrief: email.attachBrief,
        }),
      });
      setEmails((prev) => [result.email, ...prev]);
      notify('Draft duplicated.');
      setActive(result.email);
      setComposerOpen(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not duplicate the draft.', 'error');
    }
  };

  const counts = {
    all: emails.length,
    draft: emails.filter((email) => email.status !== 'sent').length,
    sent: emails.filter((email) => email.status === 'sent').length,
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Client Connect"
        title="From unanswered questions to meaningful conversations."
        description="Every draft and sent message, linked to its project. BriefReady never claims an email was read or replied to — only that the provider accepted it."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActive(null);
                setComposerOpen(true);
              }}
              className="btn btn-secondary btn-sm"
            >
              <Mail className="h-4 w-4" /> New email
            </button>
            <Link to="/workspace" className="btn btn-primary btn-sm">
              <Plus className="h-4 w-4" /> Draft from a brief
            </Link>
          </div>
        }
      />

      {status && !status.configured && !setupOpen && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] px-4 py-3 text-xs text-[color:var(--warn-ink)]">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              <span className="font-semibold">Connect your email to send directly.</span> Configure Gmail, Outlook, Custom
              SMTP, or Resend to send drafts from BriefReady. Drafts, copying, and history work either way.
            </p>
          </div>
          <button type="button" onClick={() => setSetupOpen(true)} className="btn btn-primary btn-sm shrink-0">
            <Settings2 className="h-3.5 w-3.5" /> Configure email
          </button>
        </div>
      )}

      {setupOpen && (
        <section className="rounded-[22px] border border-line bg-surface p-5">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-base font-medium text-ink">Email delivery setup</h2>
              <p className="text-xs text-faint">Save your sender settings and run a quick test email.</p>
            </div>
            <button type="button" onClick={() => setSetupOpen(false)} className="icon-btn h-8 w-8" aria-label="Close email setup">
              <X className="h-4 w-4" />
            </button>
          </div>
          <EmailDeliverySetup
            onStatusChange={(next) => {
              setStatus(next);
              if (next.configured) setSetupOpen(false);
            }}
          />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap rounded-full border border-line bg-surface2 p-1">
          {(
            [
              ['all', `All ${counts.all}`],
              ['draft', `Drafts ${counts.draft}`],
              ['sent', `Sent ${counts.sent}`],
              ['reminders', dueReminderCount > 0 ? `Auto-Reminders (${dueReminderCount})` : 'Auto-Reminders'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                tab === id ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]' : 'text-muted hover:text-ink'
              }`}
            >
              {id === 'reminders' && <BellRing className="h-3 w-3" />}
              {label}
            </button>
          ))}
        </div>

        {tab !== 'reminders' && (
          <>
            <div className="relative min-w-[10rem] flex-1 sm:max-w-[16rem]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search communications…"
                aria-label="Search communications"
                className="input !py-2 !pl-8 text-xs"
              />
            </div>

            <DropdownSelect
              value={projectFilter}
              onChange={setProjectFilter}
              ariaLabel="Filter by project"
              size="sm"
              autoWidth
              align="right"
              menuMinWidth={220}
              options={[
                { value: 'all', label: 'All projects', badge: `${emails.length}` },
                ...projects.map((project) => ({
                  value: project,
                  label: project,
                })),
              ]}
            />
          </>
        )}
      </div>

      {tab === 'reminders' ? (
        <AutoRemindersPanel
          emailConfigured={Boolean(status?.configured)}
          onCountChange={setDueReminderCount}
        />
      ) : loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : emails.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No conversations yet."
          description="Open a brief, review its open questions, then draft your first clarification email. It will appear here."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Go to a brief <Send className="h-3.5 w-3.5" />
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center text-sm text-muted">
          Nothing matches those filters.
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((email) => {
            const meta = EMAIL_STATUS[email.status] ?? EMAIL_STATUS.draft;
            return (
              <li key={email.id} className="interactive-card interactive-tilt group rounded-2xl border border-line bg-surface px-4 py-3.5">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface2 text-accent-strong transition-transform duration-200 group-hover:scale-105">
                    {email.status === 'sent' ? <Check className="h-4 w-4 text-ok" /> : <Mail className="h-4 w-4" />}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setActive(email);
                      setComposerOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-ink">{email.subject || '(no subject)'}</p>
                      <span
                        className={`chip !py-0 !text-[9px] ${
                          meta.tone === 'ok' ? 'chip-ok' : meta.tone === 'alert' ? 'chip-alert' : ''
                        }`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      To {email.to || 'no recipient'} · {email.projectTitle || 'Standalone email'}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-faint">
                      {email.status === 'sent' ? `Sent ${formatDate(email.sentAt)}` : `Edited ${relativeTime(email.updatedAt)}`}
                      {email.lastError && email.status === 'failed' ? ` · ${email.lastError}` : ''}
                    </p>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => duplicate(email)}
                      aria-label={`Duplicate ${email.subject}`}
                      title="Duplicate email"
                      className="icon-btn h-8 w-8"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {email.status !== 'sent' && (
                      <button
                        type="button"
                        onClick={() => removeDraft(email)}
                        aria-label={`Delete ${email.subject}`}
                        title="Delete draft"
                        className="icon-btn h-8 w-8 hover:!text-alert"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {composerOpen && (
        <EmailComposer
          open={composerOpen}
          onClose={() => {
            setComposerOpen(false);
            setActive(null);
            load();
          }}
          brief={activeBrief}
          analysis={activeBrief?.analysis ?? null}
          existing={active}
          userName={user?.name ?? ''}
          userEmail={user?.email ?? ''}
          onStatusChange={setStatus}
          onSaved={(email) => {
            setEmails((prev) => {
              const others = prev.filter((item) => item.id !== email.id);
              return [email, ...others];
            });
            setActive(email);
          }}
        />
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteDraft}
        title="Delete email draft?"
        description="This permanently deletes the saved draft from Client Connect."
        itemName={deleteTarget?.subject}
        consequence="The draft copy and unsent client message will be removed permanently. This cannot be undone."
        confirmLabel="Delete draft"
        cancelLabel="Keep draft"
        busy={deleting}
      />
    </div>
  );
}
