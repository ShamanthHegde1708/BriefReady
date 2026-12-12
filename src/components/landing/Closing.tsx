import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { radialNavigate } from '../../lib/motion';
import { TextScramble } from '../MotionPrimitives';
import { cursorCardProps } from './cursorMotion';

export function Closing({ sectionActive = true, onRestartPath }: { sectionActive?: boolean; onRestartPath?: () => void }) {
  const navigate = useNavigate();
  return (
    <section id="about" className="relative overflow-hidden">
      <div className="relative mx-auto max-w-[78rem] px-5 py-12 sm:px-8 lg:py-4">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div
            className="cursor-depth lg:col-span-8"
            style={{ '--depth-x': '-4px', '--depth-y': '-3px' } as CSSProperties}
          >
            <p className="landing-text eyebrow">The principle</p>
            <h2 className="landing-text landing-text-d1 mt-4 max-w-3xl text-[2.25rem] leading-[1.1] text-ink sm:text-[3rem] lg:mt-2.5 lg:text-[2.75rem]">
              <TextScramble as="span" text="Clarity isn't an extra step." active={sectionActive} durationMs={540} />
              <br />
              <span className="text-mask-reveal pr-1 italic">
                <TextScramble
                  as="span"
                  text="It's where good work begins."
                  active={sectionActive}
                  delayMs={160}
                  durationMs={560}
                  inheritColor
                />
              </span>
            </h2>
            <p className="landing-text landing-text-d2 mt-6 max-w-xl text-[0.9375rem] leading-relaxed text-muted lg:mt-3.5">
              BriefReady doesn&apos;t guess what your client wants. It helps you ask the right questions — so
              the brief, the timeline, and the relationship all start from the same page.
            </p>
            <div className="landing-text landing-text-d2 mt-8 flex flex-col gap-3 sm:flex-row sm:items-center lg:mt-5">
              <Link
                to="/register"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  radialNavigate(navigate, '/register', e);
                }}
                className="btn btn-primary btn-lg"
              >
                Start With Clarity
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
                Explore the demo
              </Link>
              {onRestartPath && (
                <button type="button" onClick={onRestartPath} className="btn btn-ghost btn-sm">
                  <ArrowLeft className="h-3.5 w-3.5" /> Revisit journey
                </button>
              )}
            </div>
          </div>

          <div className="parallax-scroll-card lg:col-span-4" data-clip-reveal="polygon" data-revealed="false" style={{ '--reveal-delay': 1, '--px-x': '8px' } as CSSProperties}>
            <div
              {...cursorCardProps}
              style={{ '--drift-x': '6px', '--drift-y': '4px' } as CSSProperties}
              className="parallax-layer-fg gradient-border press-card cursor-card rounded-[22px] p-6 lg:p-5"
            >
              <div className="landing-text flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <p className="text-sm font-medium text-ink">Built on one rule</p>
              </div>
              <p className="landing-text landing-text-d1 font-heading mt-4 text-[1.35rem] italic leading-snug text-ink lg:mt-3 lg:text-[1.2rem]">
                “Only what the client said counts as confirmed.”
              </p>
              <hr className="rule my-5 lg:my-3.5" />
              <ul className="landing-text landing-text-d2 space-y-2.5 text-xs leading-relaxed text-muted lg:space-y-1.5">
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  Quotes stay attached to every requirement.
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  Assumptions never become scope.
                </li>
                <li className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  Unanswered decisions stay unanswered.
                </li>
              </ul>
              <p className="landing-text landing-text-d3 mt-5 border-t border-line pt-4 text-[11px] text-faint lg:mt-3.5 lg:pt-3">Less guessing. Better beginnings.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
