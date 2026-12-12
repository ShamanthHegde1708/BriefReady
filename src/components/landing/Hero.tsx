import { ArrowRight, ArrowUpRight, Check, CircleAlert, Quote, Sparkles } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { radialNavigate } from '../../lib/motion';
import { TextScramble } from '../MotionPrimitives';
import { cursorCardProps } from './cursorMotion';

const HIGHLIGHTS: { text: string; tone?: 'ok' | 'warn' }[] = [
  { text: 'Hi, I need a ' },
  { text: 'modern', tone: 'warn' },
  { text: ' e-commerce website', tone: 'ok' },
  { text: ' for my clothing brand', tone: 'ok' },
  { text: ', a nice design', tone: 'warn' },
  { text: ', product pages', tone: 'ok' },
  { text: ', a shopping cart', tone: 'ok' },
  { text: ', payment integration', tone: 'warn' },
  { text: '. Finish it ASAP', tone: 'warn' },
  { text: '. I will share the logo later', tone: 'ok' },
  { text: '. Thanks!' },
];

const MARK: Record<string, string> = {
  ok: 'mark-confirmed',
  warn: 'mark-unclear',
};

export function Hero({ sectionActive = true, onAdvancePath }: { sectionActive?: boolean; onAdvancePath?: () => void }) {
  const [tracedStep, setTracedStep] = useState<'source' | 'brief'>('source');
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid max-w-[78rem] gap-10 px-5 pb-14 pt-10 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-8 lg:pb-2 lg:pt-2">
        <div
          className="cursor-depth lg:col-span-6 lg:pt-0"
          style={{ '--depth-x': '-4px', '--depth-y': '-3px' } as CSSProperties}
        >
          <p className="landing-text eyebrow inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            The Project Clarity Workspace
          </p>

          <h1 className="mt-5 text-[2.15rem] leading-[1.08] tracking-[-0.025em] text-ink sm:text-[3.4rem] lg:mt-3.5 lg:text-[3.25rem]">
            <TextScramble as="span" text="Great projects begin with" active={sectionActive} durationMs={580} />{' '}
            <span className="relative inline-block">
              <span className="text-mask-reveal relative z-10 pr-1 italic sm:whitespace-nowrap">
                <TextScramble
                  as="span"
                  text="better questions."
                  active={sectionActive}
                  delayMs={180}
                  durationMs={540}
                  inheritColor
                />
              </span>
              <span
                aria-hidden="true"
                className="kinetic-highlight absolute inset-x-[-0.15em] bottom-[0.02em] z-0 h-[0.42em] -rotate-[0.6deg] rounded-[3px]"
                style={{ background: 'var(--lav)', opacity: 0.45 }}
              />
            </span>
          </h1>

          <p className="landing-text landing-text-d1 font-heading mt-3 text-[1.15rem] italic text-accent-strong sm:text-[1.3rem] lg:mt-2.5">
            Clarity is a kindness.
          </p>

          <p className="landing-text landing-text-d2 mt-3 max-w-xl text-[1.0625rem] leading-[1.65] text-muted lg:mt-2.5 lg:text-[0.98rem] lg:leading-[1.6]">
            Turn vague client messages into clear project briefs, actionable deliverables, and conversations
            that actually move projects forward.
          </p>

          <div className="landing-text landing-text-d2 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center lg:mt-5">
            <Link
              to="/register"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                radialNavigate(navigate, '/register', e);
              }}
              className="btn btn-primary btn-lg"
            >
              Create Your First Brief
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/workspace?demo=1"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                radialNavigate(navigate, '/workspace?demo=1', e);
              }}
              className="btn btn-secondary btn-lg"
            >
              Explore a Demo
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="landing-text landing-text-d3 mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-faint lg:mt-4">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-ok" /> Every requirement traced to a real quote
            </span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span>No guessing. No invented scope.</span>
          </div>
        </div>

        {/* Layered interactive click-path composition */}
        <div className="relative lg:col-span-6">
          <div className="relative mx-auto w-full max-w-[33rem] px-1 pb-8 pt-8 sm:px-4 lg:pb-3 lg:pt-6">
            <div
              aria-hidden="true"
              className="parallax-layer-slow cursor-depth absolute inset-x-8 top-0 h-[88%] -rotate-[5deg] rounded-[22px] border border-[color:var(--alpha-border-strong)]"
              style={{
                background: 'linear-gradient(135deg in oklch, var(--accent-tint) 0%, color-mix(in oklch, var(--sage) 26%, transparent) 100%)',
                '--depth-x': '-10px',
                '--depth-y': '-8px',
                '--px-x': '-14px',
              } as CSSProperties}
            />
            <div
              aria-hidden="true"
              className="parallax-layer-mid cursor-depth absolute inset-x-4 top-2 h-[92%] rotate-[3deg] rounded-[22px] border border-[color:var(--alpha-border)] bg-surface/60 backdrop-blur-md opacity-80"
              style={{ '--depth-x': '-5px', '--depth-y': '-4px', '--px-x': '10px' } as CSSProperties}
            />

            {/* Clickable Node 1: Client message layer */}
            <article
              {...cursorCardProps}
              data-clip-reveal="circle"
              data-revealed="true"
              onClick={() => setTracedStep('source')}
              className={`paper-sheet press-card cursor-glow cursor-depth relative -rotate-[1.4deg] cursor-pointer overflow-hidden p-5 transition-all duration-300 sm:p-6 lg:p-4 ${
                tracedStep === 'source'
                  ? 'border-[color:var(--alpha-border-strong)] ring-1 ring-[color:var(--accent-line)]'
                  : 'opacity-90 hover:opacity-100'
              }`}
              style={{ '--depth-x': '4px', '--depth-y': '3px', '--reveal-delay': 0 } as CSSProperties}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="landing-text eyebrow !tracking-[0.1em] !text-[0.625rem]">
                  01 · Client message · WhatsApp
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTracedStep('brief');
                  }}
                  className="landing-text inline-flex items-center gap-1 rounded-full border border-[color:var(--alpha-border-strong)] bg-accent-tint/70 px-2.5 py-0.5 font-mono text-[10px] font-medium text-accent-strong transition-transform hover:scale-[1.03]"
                >
                  Trace path <ArrowRight className="h-2.5 w-2.5" />
                </button>
              </div>
              <p className="landing-text landing-text-d1 font-doc mt-4 text-[0.9375rem] leading-[1.75] text-ink lg:mt-2.5 lg:text-[0.875rem] lg:leading-[1.6]">
                <Quote className="mr-1 inline h-3 w-3 -translate-y-0.5 text-faint" aria-hidden="true" />
                {HIGHLIGHTS.map((part) =>
                  part.tone ? (
                    <span key={part.text} className={MARK[part.tone]}>
                      {part.text}
                    </span>
                  ) : (
                    <span key={part.text}>{part.text}</span>
                  ),
                )}
                <span className="font-heading ml-2 inline-block -rotate-2 align-baseline text-[0.85rem] italic text-accent-strong">
                  — too vague?
                </span>
              </p>

              <div className="landing-text landing-text-d2 mt-5 flex items-center gap-2 border-t border-dashed border-line pt-3 lg:mt-3 lg:pt-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--butter)] text-[10px] font-semibold text-[#63500F]">
                  JD
                </span>
                <span className="text-[11px] text-faint">from Jordan at Northline Studio</span>
                <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-faint">
                  <span className="h-1.5 w-1.5 rounded-full bg-ok" /> source of truth
                </span>
              </div>

            </article>

            {/* Animated SVG connecting path between Node 1 and Node 2 */}
            <div aria-hidden="true" className="relative z-10 -my-1 flex justify-center lg:-my-2">
              <svg width="48" height="28" viewBox="0 0 48 28" fill="none" className="overflow-visible">
                <path
                  d="M24 0 C24 10, 24 18, 24 28"
                  stroke="var(--accent)"
                  strokeOpacity={tracedStep === 'brief' ? '0.85' : '0.35'}
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  className="transition-all duration-300"
                />
                <circle
                  cx="24"
                  cy={tracedStep === 'brief' ? '24' : '6'}
                  r="4"
                  fill="var(--brand)"
                  stroke="var(--accent-strong)"
                  strokeWidth="1.5"
                  className="transition-all duration-500"
                />
              </svg>
            </div>

            {/* Clickable Node 2: Brief layer */}
            <article
              {...cursorCardProps}
              data-clip-reveal="up"
              data-revealed="true"
              onClick={() => setTracedStep('brief')}
              className={`paper-sheet press-card cursor-glow cursor-depth relative z-10 ml-3 rotate-[1.6deg] cursor-pointer overflow-hidden p-5 transition-all duration-300 sm:ml-8 sm:p-6 lg:p-4 ${
                tracedStep === 'brief'
                  ? 'border-[color:var(--alpha-border-strong)] ring-2 ring-[color:var(--accent-tint)] shadow-[var(--shadow-lift)] scale-[1.01]'
                  : 'opacity-95 hover:opacity-100'
              }`}
              style={{ '--depth-x': '9px', '--depth-y': '7px', '--reveal-delay': 1 } as CSSProperties}
            >
              <div className="landing-text flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-tint text-accent-strong">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span className="eyebrow !tracking-[0.1em] !text-[0.625rem]">02 · Project brief</span>
                </div>
                {onAdvancePath ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdvancePath();
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[color:var(--alpha-border-strong)] bg-surface2/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-accent-strong transition-colors hover:bg-accent-tint"
                  >
                    74% clear · Next step <ArrowRight className="h-2.5 w-2.5" />
                  </button>
                ) : (
                  <span className="rounded-full bg-surface2 px-2 py-0.5 font-mono text-[10px] text-muted">74% clear</span>
                )}
              </div>

              <div className="landing-text landing-text-d1 mt-4 grid gap-2 sm:grid-cols-2 lg:mt-2.5">
                <div className="rounded-lg border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-2.5 lg:p-2">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--ok-ink)]">
                    <Check className="h-3 w-3" /> Confirmed
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-ink">E-commerce website</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[color:var(--ok-ink)]/80">“e-commerce website”</p>
                </div>
                <div className="rounded-lg border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] p-2.5 lg:p-2">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--warn-ink)]">
                    <CircleAlert className="h-3 w-3" /> Unclear
                  </p>
                  <p className="mt-1 text-[12px] leading-snug text-ink">“ASAP”</p>
                  <p className="mt-0.5 text-[10px] text-[color:var(--warn-ink)]/85">No dated deadline.</p>
                </div>
              </div>

              <div className="landing-text landing-text-d2 mt-3 space-y-1.5 lg:mt-2 lg:space-y-1">
                {[
                  'How many pages should this include?',
                  'Who will provide the content and images?',
                  'What counts as complete for sign-off?',
                ].map((question, index) => (
                  <div key={question} className="flex items-center gap-2 rounded-md bg-surface2 px-2.5 py-1.5">
                    <span className="font-mono text-[9px] text-faint">0{index + 1}</span>
                    <span className="truncate text-[11px] text-muted">{question}</span>
                  </div>
                ))}
              </div>
            </article>

            <div
              className="parallax-layer-mid cursor-depth absolute right-1 top-0 z-20 rotate-[2deg] sm:right-3"
              style={{ '--depth-x': '14px', '--depth-y': '10px', '--px-x': '12px' } as CSSProperties}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-2.5 py-1 text-[10px] font-medium text-[color:var(--alert-ink)] shadow-sm">
                <CircleAlert className="h-3 w-3" /> 3 missing decisions
              </span>
            </div>
            <div
              className="parallax-layer-fg cursor-depth absolute bottom-0 left-0 z-20 -rotate-[2deg]"
              style={{ '--depth-x': '12px', '--depth-y': '9px' } as CSSProperties}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-2.5 py-1 text-[10px] font-medium text-[color:var(--ok-ink)] shadow-sm">
                <Check className="h-3 w-3" /> 6 confirmed from source
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
