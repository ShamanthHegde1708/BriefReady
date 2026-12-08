import { useEffect, useState } from 'react';
import { ArrowRight, Download, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeading } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { BRIEF_STATUS, formatDate, relativeTime } from '../lib/format';
import { loadDemoBrief, type BriefRecord } from '../lib/records';
import { useToast } from '../lib/toast';
import { downloadTextFile, formatBriefAsText } from '../utils/export';

const REPLY_SEPARATOR = '\n\n--- Client reply ---\n';

function parseRevisions(brief: BriefRecord) {
  const parts = brief.originalRequest.split(REPLY_SEPARATOR).filter((p) => p.trim().length > 0);
  return parts.map((text, index) => ({
    version: `v${index + 1}.0`,
    label: index === 0 ? 'Initial client request' : `Client update #${index}`,
    excerpt: text.trim(),
  }));
}

export function VersionHistory() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      const demo = loadDemoBrief();
      setBriefs(demo ? [demo] : []);
      setLoading(false);
      return;
    }

    api<{ briefs: BriefRecord[] }>('/briefs')
      .then((data) => {
        if (!cancelled) setBriefs(data.briefs);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [user]);

  const exportSnapshot = (brief: BriefRecord) => {
    const slug = brief.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'brief';
    downloadTextFile(`${slug}-snapshot.txt`, formatBriefAsText(brief.briefSections));
    notify('Brief snapshot exported.');
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Version history"
        title="Track how every brief evolved."
        description="Every initial request, applied client reply, and updated scope snapshot kept in chronological order."
      />

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className="skeleton h-28 rounded-[22px]" />
          ))}
        </div>
      ) : briefs.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" />}
          title="No brief versions recorded yet"
          description="Once you analyze a request or apply client replies, each scope revision appears here."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create New Brief
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {briefs.map((brief) => {
            const revisions = parseRevisions(brief);
            const meta = BRIEF_STATUS[brief.status] ?? BRIEF_STATUS.draft;
            return (
              <article key={brief.id} className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-medium text-ink">{brief.title}</h2>
                      <span className={`chip ${meta.tone === 'ok' ? 'chip-ok' : meta.tone === 'warn' ? 'chip-warn' : 'chip-accent'} !py-0.5 !text-[10px]`}>
                        {meta.label}
                      </span>
                      <span className="font-mono text-[10px] text-faint">
                        {revisions.length} revision{revisions.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-faint">
                      Created {formatDate(brief.createdAt)} · Last updated {relativeTime(brief.updatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => exportSnapshot(brief)} className="btn btn-secondary btn-sm">
                      <Download className="h-3.5 w-3.5" /> Export
                    </button>
                    <Link
                      to={user ? `/workspace?id=${brief.id}` : '/workspace?demo=1'}
                      className="btn btn-primary btn-sm"
                    >
                      Open in workspace <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <ol className="mt-4 space-y-2.5 border-l-2 border-line pl-4">
                  {revisions.map((rev, idx) => (
                    <li key={rev.version} className="interactive-card relative rounded-xl border border-line bg-surface2/55 p-3 transition-transform duration-200 hover:translate-x-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold text-accent-strong">
                          {rev.version} · {rev.label}
                        </span>
                        {idx === revisions.length - 1 && (
                          <span className="chip chip-ok !py-0 !text-[9px]">Latest</span>
                        )}
                      </div>
                      <p className="font-doc mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">{rev.excerpt}</p>
                    </li>
                  ))}
                </ol>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
