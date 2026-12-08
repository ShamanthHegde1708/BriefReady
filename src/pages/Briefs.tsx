import { ArrowRight, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeading } from '../components/ui';
import { api } from '../lib/api';
import { BRIEF_STATUS, plural, relativeTime } from '../lib/format';
import type { BriefRecord } from '../lib/records';
import { useToast } from '../lib/toast';

type Filter = 'all' | 'draft' | 'in_review' | 'ready';

export function Briefs() {
  const { notify } = useToast();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = () => {
    api<{ briefs: BriefRecord[] }>('/briefs')
      .then((data) => setBriefs(data.briefs))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return briefs
      .filter((brief) => filter === 'all' || brief.status === filter)
      .filter(
        (brief) =>
          !term ||
          brief.title.toLowerCase().includes(term) ||
          brief.originalRequest.toLowerCase().includes(term),
      );
  }, [briefs, filter, search]);

  const remove = async (brief: BriefRecord) => {
    if (!window.confirm(`Delete “${brief.title}”? This cannot be undone.`)) return;
    try {
      await api(`/briefs/${brief.id}`, { method: 'DELETE' });
      setBriefs((prev) => prev.filter((item) => item.id !== brief.id));
      notify('Brief deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete the brief.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="My projects"
        title="Every project, one honest record."
        description="Open a brief to continue where you left off. Only confirmed client facts are ever treated as scope."
        action={
          <Link to="/workspace" className="btn btn-primary btn-sm">
            <Plus className="h-4 w-4" /> Create New Brief
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search briefs…"
            aria-label="Search briefs"
            className="input !py-2 !pl-8 text-sm"
          />
        </div>
        <div className="inline-flex rounded-full border border-line bg-surface2 p-1">
          {(
            [
              ['all', 'All'],
              ['draft', 'Drafts'],
              ['in_review', 'In review'],
              ['ready', 'Ready'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={filter === id}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.96] ${
                filter === id ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto font-mono text-[11px] text-faint">{plural(visible.length, 'brief')}</span>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="skeleton h-44 rounded-2xl" />
          ))}
        </div>
      ) : briefs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Your first brief starts with a client message."
          description="Paste a request into the workspace. You will leave with confirmed requirements, open questions, and a document you can send."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create your first brief <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center text-sm text-muted">
          No briefs match those filters.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((brief) => {
            const meta = BRIEF_STATUS[brief.status] ?? BRIEF_STATUS.draft;
            const open = (brief.analysis?.unclear.length ?? 0) + (brief.analysis?.missing.length ?? 0);
            return (
              <li key={brief.id} className="interactive-card interactive-tilt group relative flex flex-col rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="chip !text-[10px]">
                    <FileText className="h-3 w-3 text-accent" /> Project brief
                  </span>
                  <span
                    className={`chip !text-[10px] ${
                      meta.tone === 'ok' ? 'chip-ok' : meta.tone === 'warn' ? 'chip-warn' : meta.tone === 'accent' ? 'chip-accent' : ''
                    }`}
                  >
                    {meta.label}
                  </span>
                </div>

                <Link to={`/workspace?brief=${brief.id}`} className="mt-3 block flex-1">
                  <h2 className="line-clamp-2 text-lg leading-snug text-ink group-hover:text-accent-strong">{brief.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                    {brief.originalRequest || 'No original request saved.'}
                  </p>
                </Link>

                <div className="mt-4 grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-lg bg-[color:var(--ok-bg)] py-1.5">
                    <p className="font-mono text-xs font-semibold text-[color:var(--ok-ink)]">{brief.analysis?.confirmed.length ?? 0}</p>
                    <p className="text-[9px] text-[color:var(--ok-ink)]/80">confirmed</p>
                  </div>
                  <div className="rounded-lg bg-[color:var(--warn-bg)] py-1.5">
                    <p className="font-mono text-xs font-semibold text-[color:var(--warn-ink)]">{brief.analysis?.unclear.length ?? 0}</p>
                    <p className="text-[9px] text-[color:var(--warn-ink)]/80">unclear</p>
                  </div>
                  <div className="rounded-lg bg-[color:var(--alert-bg)] py-1.5">
                    <p className="font-mono text-xs font-semibold text-[color:var(--alert-ink)]">{brief.analysis?.missing.length ?? 0}</p>
                    <p className="text-[9px] text-[color:var(--alert-ink)]/80">missing</p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                  <span className="text-[10px] text-faint">
                    {open > 0 ? `${open} open` : 'No open decisions'} · {relativeTime(brief.updatedAt)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => remove(brief)}
                      aria-label={`Delete ${brief.title}`}
                      className="rounded p-1 text-faint opacity-100 transition-opacity hover:text-alert focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      to={`/workspace?brief=${brief.id}`}
                      aria-label={`Open ${brief.title}`}
                      className="rounded p-1 text-faint transition-colors hover:text-ink"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
