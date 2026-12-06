import { ArrowRight, FileText, Mail, PenLine } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeading } from '../components/ui';
import { api } from '../lib/api';
import { relativeTime } from '../lib/format';
import type { BriefRecord, EmailRecord } from '../lib/records';

export function Drafts() {
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<{ emails: EmailRecord[] }>('/emails'),
    ])
      .then(([briefData, emailData]) => {
        setBriefs(briefData.briefs);
        setEmails(emailData.emails);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const briefDrafts = useMemo(
    () => briefs.filter((brief) => brief.status === 'draft' || brief.status === 'in_review'),
    [briefs],
  );
  const emailDrafts = useMemo(() => emails.filter((email) => email.status !== 'sent'), [emails]);

  const empty = !loading && briefDrafts.length === 0 && emailDrafts.length === 0;

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Saved drafts"
        title="Nothing is lost mid-thought."
        description="Briefs in progress and emails you have not sent yet. Open either one and continue exactly where you stopped."
      />

      {empty ? (
        <EmptyState
          icon={<PenLine className="h-5 w-5" />}
          title="No drafts yet."
          description="Start a brief or draft a client email — everything saves automatically while you think."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Start a brief <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg text-ink">
                <FileText className="h-4 w-4 text-accent" /> Brief drafts
              </h2>
              <span className="font-mono text-[10px] text-faint">{briefDrafts.length}</span>
            </div>
            <div className="mt-3 space-y-2">
              {loading && [0, 1].map((item) => <div key={item} className="skeleton h-20 rounded-2xl" />)}
              {!loading && briefDrafts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line bg-surface px-4 py-8 text-center text-xs text-faint">
                  No unfinished briefs.
                </p>
              )}
              {briefDrafts.map((brief) => (
                <Link
                  key={brief.id}
                  to={`/workspace?brief=${brief.id}`}
                  className="group flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 transition-colors hover:border-linestrong"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color:var(--warn-bg)] text-[color:var(--warn-ink)]">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{brief.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-faint">
                      {brief.analysis?.confirmed.length ?? 0} confirmed · saved {relativeTime(brief.updatedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </section>

          <section className="min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg text-ink">
                <Mail className="h-4 w-4 text-accent" /> Email drafts
              </h2>
              <span className="font-mono text-[10px] text-faint">{emailDrafts.length}</span>
            </div>
            <div className="mt-3 space-y-2">
              {loading && [0, 1].map((item) => <div key={item} className="skeleton h-20 rounded-2xl" />)}
              {!loading && emailDrafts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line bg-surface px-4 py-8 text-center text-xs text-faint">
                  No email drafts waiting.
                </p>
              )}
              {emailDrafts.map((email) => (
                <Link
                  key={email.id}
                  to={`/client-connect?draft=${email.id}`}
                  className="group flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 transition-colors hover:border-linestrong"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface2 text-accent-strong">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{email.subject || '(no subject)'}</p>
                    <p className="mt-0.5 truncate text-[11px] text-faint">
                      {email.to || 'No recipient yet'} · {email.projectTitle || 'Standalone'} ·{' '}
                      {relativeTime(email.updatedAt)}
                    </p>
                  </div>
                  <span className="chip !text-[9px]">{email.status === 'failed' ? 'Not delivered' : 'Draft'}</span>
                  <ArrowRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
