import { ArrowRight, Check, CircleAlert, HelpCircle, RotateCcw } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { TextScramble } from '../MotionPrimitives';
import { cursorCardProps } from './cursorMotion';

type Finding = {
  id: string;
  kind: 'confirmed' | 'unclear' | 'missing';
  label: string;
  detail: string;
};

const FINDINGS: Finding[] = [
  { id: 'website', kind: 'confirmed', label: 'Website required', detail: 'Stated directly: “Need a modern website”.' },
  { id: 'modern', kind: 'unclear', label: '“Modern” design', detail: 'No visual direction, references, or brand mood.' },
  { id: 'asap', kind: 'unclear', label: '“ASAP”', detail: 'No launch date or milestone deadline.' },
  { id: 'pages', kind: 'missing', label: 'Page count', detail: 'Unmentioned — drives design hours and timeline.' },
  { id: 'content', kind: 'missing', label: 'Content responsibility', detail: 'No owner for copy, photography, or assets.' },
  { id: 'acceptance', kind: 'missing', label: 'Acceptance criteria', detail: 'No definition of done or sign-off process.' },
];

const KIND = {
  confirmed: {
    chip: 'chip-ok',
    icon: Check,
    label: 'Confirmed',
  },
  unclear: {
    chip: 'chip-warn',
    icon: HelpCircle,
    label: 'Unclear',
  },
  missing: {
    chip: 'chip-alert',
    icon: CircleAlert,
    label: 'Missing',
  },
} as const;

export function BeforeAfter({ sectionActive = true, onAdvancePath }: { sectionActive?: boolean; onAdvancePath?: () => void }) {
  const [active, setActive] = useState<string | null>('modern');
  const [revealed, setRevealed] = useState(true);

  return (
    <section id="how-it-works" className="py-12 lg:py-2">
      <div className="mx-auto max-w-[78rem] px-5 sm:px-8">
        <div
          className="cursor-depth flex flex-wrap items-end justify-between gap-6"
          style={{ '--depth-x': '-3px', '--depth-y': '-2px' } as CSSProperties}
        >
          <div className="max-w-2xl">
            <p className="landing-text eyebrow">The translation, in one screen</p>
            <h2 className="landing-text landing-text-d1 mt-3 text-[2rem] leading-[1.12] text-ink sm:text-[2.35rem]">
              <TextScramble as="span" text="One message in." active={sectionActive} durationMs={500} />{' '}
              <span className="oklch-text-gradient italic">
                <TextScramble
                  as="span"
                  text="A shared understanding out."
                  active={sectionActive}
                  delayMs={150}
                  durationMs={560}
                  inheritColor
                />
              </span>
            </h2>
            <p className="landing-text landing-text-d2 mt-2 text-sm leading-relaxed text-muted sm:text-[0.95rem]">
              BriefReady keeps the client&apos;s exact words visible while it separates what is known from what
              still needs a conversation. Select a finding to trace it back to the source.
            </p>
          </div>
          <div className="landing-text landing-text-d2">
            <button
              type="button"
              onClick={() => setRevealed((prev) => !prev)}
              className="btn btn-secondary btn-sm"
              aria-pressed={revealed}
            >
              {revealed ? <RotateCcw className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              {revealed ? 'Reset comparison' : 'Reveal the brief'}
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:mt-4 lg:grid-cols-12">
          {/* BEFORE */}
          <div className="parallax-scroll-card relative lg:col-span-5" data-clip-reveal="left" data-revealed="false">
            <div
              className="parallax-layer-slow cursor-depth absolute left-3 top-3 -z-0 h-full w-full rounded-[22px] border border-[color:var(--alpha-border)] bg-surface/60"
              style={{ '--depth-x': '-7px', '--depth-y': '-6px', '--px-x': '-10px' } as CSSProperties}
              aria-hidden="true"
            />
            <article
              {...cursorCardProps}
              style={{ '--drift-x': '3px', '--drift-y': '2px' } as CSSProperties}
              className="paper-sheet cursor-card relative h-full overflow-hidden rounded-[22px] p-6 sm:p-7 lg:p-5"
            >
              <div className="landing-text flex items-center justify-between">
                <span className="eyebrow">Before · the request</span>
                <span className="font-mono text-[10px] text-faint">26 words</span>
              </div>

              <p className="landing-text landing-text-d1 font-heading mt-7 text-[1.55rem] leading-[1.4] text-ink sm:text-[1.7rem] lg:mt-4 lg:text-[1.45rem]">
                &ldquo;Need a{' '}
                <button
                  type="button"
                  onMouseEnter={() => setActive('modern')}
                  onFocus={() => setActive('modern')}
                  onClick={() => setActive('modern')}
                  className={`rounded px-1 transition-colors ${active === 'modern' ? 'mark-active' : 'mark-unclear'}`}
                >
                  modern
                </button>{' '}
                <button
                  type="button"
                  onMouseEnter={() => setActive('website')}
                  onFocus={() => setActive('website')}
                  onClick={() => setActive('website')}
                  className={`rounded px-1 transition-colors ${active === 'website' ? 'mark-active' : 'mark-confirmed'}`}
                >
                  website
                </button>{' '}
                <button
                  type="button"
                  onMouseEnter={() => setActive('asap')}
                  onFocus={() => setActive('asap')}
                  onClick={() => setActive('asap')}
                  className={`rounded px-1 transition-colors ${active === 'asap' ? 'mark-active' : 'mark-unclear'}`}
                >
                  ASAP
                </button>
                .&rdquo;
              </p>

              <div className="landing-text landing-text-d2 mt-8 space-y-2 border-t border-dashed border-line pt-5 lg:mt-5 lg:pt-3.5">
                <p className="font-heading text-sm italic text-faint">What it does not say:</p>
                <div className="flex flex-wrap gap-1.5">
                  {['page count', 'content owner', 'acceptance criteria'].map((gap) => (
                    <button
                      key={gap}
                      type="button"
                      onClick={() => setActive(gap === 'page count' ? 'pages' : gap === 'content owner' ? 'content' : 'acceptance')}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                        active === (gap === 'page count' ? 'pages' : gap === 'content owner' ? 'content' : 'acceptance')
                          ? 'border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] text-[color:var(--alert-ink)]'
                          : 'border-line text-faint hover:text-ink'
                      }`}
                    >
                      no {gap}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          </div>

          {/* AFTER */}
          <div className="lg:col-span-7" data-clip-reveal="right" data-revealed="false" style={{ '--reveal-delay': 1 } as CSSProperties}>
            <div
              {...cursorCardProps}
              style={{ '--drift-x': '6px', '--drift-y': '4px' } as CSSProperties}
              className="glass-surface cursor-card relative h-full overflow-hidden rounded-[22px] p-6 sm:p-8 lg:p-5"
            >
              <div className="landing-text flex items-center justify-between">
                <span className="eyebrow">After · the brief</span>
                <span className="chip chip-accent">Ready to ask</span>
              </div>

              <div className="mt-5 divide-y divide-line lg:mt-3">
                {revealed ? (
                  FINDINGS.map((finding, index) => {
                    const meta = KIND[finding.kind];
                    const Icon = meta.icon;
                    const isActive = active === finding.id;
                    return (
                      <button
                        key={finding.id}
                        type="button"
                        onClick={() => setActive(finding.id)}
                        onMouseEnter={() => setActive(finding.id)}
                        className={`flex w-full items-start gap-3 py-3.5 text-left transition-colors lg:py-2 ${
                          isActive ? 'bg-surface2/80' : 'hover:bg-surface2/50'
                        }`}
                      >
                        <span className={`chip ${meta.chip} mt-0.5 shrink-0`}>
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                        <span className="landing-text min-w-0 flex-1" style={{ transitionDelay: `${Math.min(index, 3) * 35}ms` }}>
                          <span className="block text-sm font-medium text-ink">{finding.label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted">{finding.detail}</span>
                        </span>
                        <ArrowRight
                          className={`mt-1.5 h-3.5 w-3.5 shrink-0 transition-all ${
                            isActive ? 'translate-x-0 text-accent opacity-100' : '-translate-x-1 opacity-0'
                          }`}
                        />
                      </button>
                    );
                  })
                ) : (
                  <div className="space-y-3 py-4">
                    {[0, 1, 2, 3, 4].map((row) => (
                      <div key={row} className="flex items-center gap-3">
                        <div className="skeleton h-5 w-20 rounded-full" />
                        <div className="skeleton h-4 flex-1" />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--alpha-border)] pt-4">
                <p className="text-[11px] text-faint">Six findings from one 26-word message — none of them invented.</p>
                {onAdvancePath ? (
                  <button
                    type="button"
                    onClick={onAdvancePath}
                    className="btn btn-soft btn-sm !py-1.5 text-[11px]"
                  >
                    Next: Explore toolset <ArrowRight className="h-3 w-3" />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-strong">
                    Source traceability on <ArrowRight className="h-3 w-3" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
