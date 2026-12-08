import { ArrowRight, ArrowUpRight, Check, CircleAlert, Quote, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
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

export function Hero() {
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

          <h1 className="landing-text landing-text-d1 mt-5 text-[2.15rem] leading-[1.06] tracking-[-0.025em] text-ink sm:text-[3.4rem] lg:mt-3.5 lg:text-[3.25rem]">
            Great projects begin with{' '}
            <span className="relative inline-block">
              <span className="relative z-10 sm:whitespace-nowrap italic">better questions.</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-[-0.15em] bottom-[0.02em] z-0 h-[0.42em] -rotate-[0.6deg] rounded-[3px]"
                style={{ background: 'var(--lav)', opacity: 0.85 }}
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
            <Link to="/register" className="btn btn-primary btn-lg">
              Create Your First Brief
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/workspace?demo=1" className="btn btn-secondary btn-lg">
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

        {/* Layered document composition */}
        <div className="relative lg:col-span-6">
          <div className="relative mx-auto w-full max-w-[33rem] px-1 pb-8 pt-4 sm:px-4 lg:pb-2 lg:pt-1">
            <div
              aria-hidden="true"
              className="cursor-depth absolute inset-x-8 top-0 h-[88%] -rotate-[5deg] rounded-[22px] border border-[color:var(--accent-line)]"
              style={{ background: 'var(--accent-tint)', '--depth-x': '-10px', '--depth-y': '-8px' } as CSSProperties}
            />
            <div
              aria-hidden="true"
              className="cursor-depth absolute inset-x-4 top-2 h-[92%] rotate-[3deg] rounded-[22px] border border-line bg-surface opacity-70"
              style={{ '--depth-x': '-5px', '--depth-y': '-4px' } as CSSProperties}
            />

            {/* Client message layer */}
            <article
              {...cursorCardProps}
              className="paper-sheet cursor-glow cursor-depth relative -rotate-[1.4deg] overflow-hidden p-5 sm:p-6 lg:p-4"
              style={{ '--depth-x': '4px', '--depth-y': '3px' } as CSSProperties}
            >
              <div className="flex items-center justify-between">
                <span className="landing-text eyebrow !tracking-[0.1em] !text-[0.625rem]">Client message · WhatsApp</span>
                <span className="landing-text rounded-full border border-line bg-surface2 px-2 py-0.5 font-mono text-[10px] text-faint">
                  8:42 am
                </span>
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

            {/* Brief layer */}
            <article
              {...cursorCardProps}
              className="paper-sheet cursor-glow cursor-depth relative z-10 -mt-5 ml-3 rotate-[1.6deg] overflow-hidden p-5 sm:ml-8 sm:p-6 lg:-mt-4 lg:p-4"
              style={{ '--depth-x': '9px', '--depth-y': '7px' } as CSSProperties}
            >
              <div className="landing-text flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-tint text-accent-strong">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span className="eyebrow !tracking-[0.1em] !text-[0.625rem]">Project brief</span>
                </div>
                <span className="rounded-full bg-surface2 px-2 py-0.5 font-mono text-[10px] text-muted">74% clear</span>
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
              className="cursor-depth absolute right-0 top-1 z-20 rotate-[3deg]"
              style={{ '--depth-x': '14px', '--depth-y': '10px' } as CSSProperties}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-2.5 py-1 text-[10px] font-medium text-[color:var(--alert-ink)] shadow-sm">
                <CircleAlert className="h-3 w-3" /> 3 missing decisions
              </span>
            </div>
            <div
              className="cursor-depth absolute bottom-0 left-0 z-20 -rotate-[2deg]"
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
