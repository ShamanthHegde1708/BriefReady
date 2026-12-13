import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Layers,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { openHelpGuide } from '../components/HelpGuideModal';
import { PageHeading } from '../components/ui';
import { CURRENT_VERSION, RELEASES, type ReleaseCategory } from '../data/releases';

type FilterKind = 'all' | ReleaseCategory;

const CATEGORY_META: Record<ReleaseCategory, { label: string; chip: string }> = {
  promised: { label: 'Promised Addition', chip: 'chip-ok' },
  feature: { label: 'New Feature', chip: 'chip-accent' },
  ui: { label: 'UI & Flow', chip: 'chip-accent' },
  security: { label: 'Security & Stability', chip: 'chip-warn' },
};

export function WhatsNew() {
  const [filter, setFilter] = useState<FilterKind>('all');

  const filteredReleases = RELEASES.map((release) => ({
    ...release,
    items:
      filter === 'all'
        ? release.items
        : release.items.filter((item) => item.category === filter),
  })).filter((release) => release.items.length > 0);

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={`Version changes · ${CURRENT_VERSION}`}
        title="What's new in BriefReady."
        description="Track released versions, newly shipped promised systems, UI upgrades, and security improvements across the platform."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-3 py-1.5 font-mono text-xs font-semibold text-accent-strong">
              <Tag className="h-3.5 w-3.5" />
              {CURRENT_VERSION}
            </span>
            <button
              type="button"
              onClick={() => openHelpGuide('overview')}
              className="btn btn-secondary btn-sm"
            >
              <HelpCircle className="h-3.5 w-3.5" /> Open App Guide
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', 'All updates'],
            ['promised', 'Promised additions'],
            ['feature', 'Features'],
            ['ui', 'UI & smooth flow'],
            ['security', 'Security'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            aria-pressed={filter === id}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === id
                ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-accent-strong'
                : 'border-line bg-surface text-muted hover:border-linestrong hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div key={filter} className="tab-panel-enter space-y-5">
        {filteredReleases.map((release, releaseIndex) => (
          <section
            key={release.version}
            className={`interactive-card rounded-[24px] border p-5 sm:p-6 ${
              releaseIndex === 0
                ? 'border-[color:var(--accent-line)] bg-surface'
                : 'border-line bg-surface'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-strong">
                    <Sparkles className="h-3 w-3" />
                    {release.version}
                  </span>
                  <span className="rounded-full border border-line bg-surface2 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">
                    {release.badge}
                  </span>
                  <span className="text-xs text-faint">{release.date}</span>
                </div>
                <h2 className="mt-2.5 text-lg font-medium text-ink sm:text-xl">{release.title}</h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">{release.summary}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {release.items.map((item) => {
                const meta = CATEGORY_META[item.category];
                return (
                  <article
                    key={item.title}
                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                      item.category === 'promised'
                        ? 'border-[color:var(--ok-line)] bg-[color:var(--ok-bg)]/45'
                        : 'border-line bg-surface2/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-ink">{item.title}</h3>
                        <span className={`chip shrink-0 !text-[10px] ${meta.chip}`}>
                          {item.category === 'promised' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : item.category === 'security' ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <Layers className="h-3 w-3" />
                          )}
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-muted">{item.summary}</p>
                    </div>

                    {item.to && (
                      <div className="mt-3 border-t border-line/60 pt-2.5">
                        <Link
                          to={item.to}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-strong hover:underline"
                        >
                          {item.actionLabel || 'Open'}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
