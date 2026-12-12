import { ArrowRight, Check, FileText, MessageSquareQuote, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CinematicLogoIntro, shouldPlayLogoIntro } from '../components/CinematicLogoIntro';
import { Footer } from '../components/Footer';
import { BeforeAfter } from '../components/landing/BeforeAfter';
import { Bento } from '../components/landing/Bento';
import { Closing } from '../components/landing/Closing';
import { cursorCardProps, shouldAnimateCursor } from '../components/landing/cursorMotion';
import { Hero } from '../components/landing/Hero';
import { Navbar } from '../components/Navbar';
import { useClipRevealObserver } from '../lib/useClipReveal';

const PRINCIPLES = [
  {
    icon: MessageSquareQuote,
    title: 'Keep the source',
    text: 'The original message stays visible, phrase by phrase.',
  },
  {
    icon: ShieldCheck,
    title: 'Never infer scope',
    text: 'If it was not written, it is not confirmed — it is a question.',
  },
  {
    icon: FileText,
    title: 'Leave with a document',
    text: 'A brief you can edit, export, and send the same afternoon.',
  },
];

const PAGE_LABELS = ['Overview', 'Before & After', 'Features', 'Get Started'] as const;
const HASH_TO_INDEX: Record<string, number> = {
  '#how-it-works': 1,
  '#features': 2,
  '#about': 3,
};
type SectionState = 'above' | 'active' | 'below';

function deriveDesktopStates(activeIdx: number): SectionState[] {
  return PAGE_LABELS.map((_, idx) => (idx < activeIdx ? 'above' : idx === activeIdx ? 'active' : 'below'));
}

export function Landing() {
  const location = useLocation();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const stepLockUntilRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [introRevealed, setIntroRevealed] = useState(() => !shouldPlayLogoIntro());
  const [states, setStates] = useState<SectionState[]>(() => deriveDesktopStates(0));

  useClipRevealObserver(rootRef, activeIndex);

  const scrollToSection = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(PAGE_LABELS.length - 1, index));
    const target = sectionRefs.current[clamped];
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isDesktop = window.innerWidth >= 1024;

    activeIndexRef.current = clamped;
    stepLockUntilRef.current = Date.now() + 400;
    setActiveIndex(clamped);

    if (isDesktop) {
      if (target) target.scrollTop = 0;
      const root = rootRef.current;
      if (root && !reducedMotion) {
        const progress = clamped / Math.max(1, PAGE_LABELS.length - 1);
        root.style.setProperty('--scroll-y', `${(clamped * 140).toFixed(1)}px`);
        root.style.setProperty('--scroll-progress', progress.toFixed(4));
        document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));
      }
      setStates((prev) => {
        const next = deriveDesktopStates(clamped);
        return prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next;
      });
      return;
    }

    if (!target) return;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 72);
    try {
      window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
    } catch {
      /* jsdom */
    }
  }, []);

  useEffect(() => {
    const targetIdx = HASH_TO_INDEX[location.hash];
    if (typeof targetIdx === 'number') {
      scrollToSection(targetIdx);
    }
  }, [location.hash, scrollToSection]);

  useEffect(() => {
    let frame = 0;

    const isReducedMotion = () =>
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const updateStates = () => {
      frame = 0;
      const vh = window.innerHeight;
      if (!vh) return;

      if (window.innerWidth >= 1024) {
        const current = activeIndexRef.current;
        setStates((prev) => {
          const next = deriveDesktopStates(current);
          return prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next;
        });
        return;
      }

      // On mobile/tablet (<1024px), keep all sections naturally visible in flow without
      // mutating `states` on every scroll frame (prevents re-render stutter during inertia scroll).
      setStates((prev) => (prev.every((v) => v === 'active') ? prev : PAGE_LABELS.map(() => 'active')));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(updateStates);
    };

    const handleWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024 || isReducedMotion()) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 6) return;

      const currentSection = sectionRefs.current[activeIndexRef.current];
      if (currentSection && currentSection.scrollHeight > currentSection.clientHeight + 4) {
        const scrollingDown = e.deltaY > 0;
        const atTop = currentSection.scrollTop <= 2;
        const atBottom =
          currentSection.scrollTop + currentSection.clientHeight >= currentSection.scrollHeight - 2;
        if ((scrollingDown && !atBottom) || (!scrollingDown && !atTop)) {
          return;
        }
      }

      e.preventDefault();
      if (Date.now() < stepLockUntilRef.current) return;

      const dir = e.deltaY > 0 ? 1 : -1;
      const currentIdx = activeIndexRef.current;
      const nextIdx = Math.max(0, Math.min(PAGE_LABELS.length - 1, currentIdx + dir));
      if (nextIdx !== currentIdx) {
        scrollToSection(nextIdx);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 1024 || isReducedMotion()) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      let dir = 0;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') dir = 1;
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') dir = -1;
      if (!dir) return;

      e.preventDefault();
      if (Date.now() < stepLockUntilRef.current) return;

      const currentIdx = activeIndexRef.current;
      const nextIdx = Math.max(0, Math.min(PAGE_LABELS.length - 1, currentIdx + dir));
      if (nextIdx !== currentIdx) {
        scrollToSection(nextIdx);
      }
    };

    const handleHashChange = () => {
      const idx = HASH_TO_INDEX[window.location.hash];
      if (typeof idx === 'number') {
        scrollToSection(idx);
      }
    };

    updateStates();
    const isDesktopViewport = window.innerWidth >= 1024;
    window.addEventListener('resize', schedule, { passive: true });
    if (isDesktopViewport) {
      window.addEventListener('wheel', handleWheel, { passive: false });
    }
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [scrollToSection]);

  const setRef = (index: number) => (node: HTMLDivElement | null) => {
    sectionRefs.current[index] = node;
  };

  useEffect(() => {
    if (!shouldAnimateCursor()) return;
    const root = rootRef.current;
    if (!root) return;

    const target = { cx: 0, cy: 0, px: 50, py: 40 };
    const current = { cx: 0, cy: 0, px: 50, py: 40 };
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      const ease = 0.12;
      current.cx += (target.cx - current.cx) * ease;
      current.cy += (target.cy - current.cy) * ease;
      current.px += (target.px - current.px) * ease;
      current.py += (target.py - current.py) * ease;

      root.style.setProperty('--cx', current.cx.toFixed(4));
      root.style.setProperty('--cy', current.cy.toFixed(4));
      root.style.setProperty('--cursor-x', `${current.px.toFixed(2)}%`);
      root.style.setProperty('--cursor-y', `${current.py.toFixed(2)}%`);

      const settled =
        Math.abs(target.cx - current.cx) < 0.001 &&
        Math.abs(target.cy - current.cy) < 0.001 &&
        Math.abs(target.px - current.px) < 0.05 &&
        Math.abs(target.py - current.py) < 0.05;

      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startTick = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      const nx = Math.max(0, Math.min(1, e.clientX / w));
      const ny = Math.max(0, Math.min(1, e.clientY / h));
      target.cx = (nx - 0.5) * 2;
      target.cy = (ny - 0.5) * 2;
      target.px = nx * 100;
      target.py = ny * 100;
      startTick();
    };

    const handleReset = () => {
      target.cx = 0;
      target.cy = 0;
      target.px = 50;
      target.py = 40;
      startTick();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleReset);
    window.addEventListener('blur', handleReset);

    let scrollRaf = 0;
    const syncScrollParallax = () => {
      scrollRaf = 0;
      if (window.innerWidth >= 1024) {
        const activeEl = sectionRefs.current[activeIndexRef.current];
        const innerScroll = activeEl ? activeEl.scrollTop : 0;
        const progress = activeIndexRef.current / Math.max(1, PAGE_LABELS.length - 1);
        const virtualY = activeIndexRef.current * 140 + innerScroll;
        root.style.setProperty('--scroll-y', `${virtualY.toFixed(1)}px`);
        root.style.setProperty('--scroll-progress', progress.toFixed(4));
        document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));
        return;
      }
      const y = window.scrollY || 0;
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const progress = Math.max(0, Math.min(1, y / maxScroll));
      root.style.setProperty('--scroll-y', `${y.toFixed(1)}px`);
      root.style.setProperty('--scroll-progress', progress.toFixed(4));
      document.documentElement.style.setProperty('--scroll-progress', progress.toFixed(4));
    };
    const onScroll = () => {
      if (!scrollRaf) scrollRaf = window.requestAnimationFrame(syncScrollParallax);
    };
    syncScrollParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    sectionRefs.current.forEach((sec) => sec?.addEventListener('scroll', onScroll, { passive: true }));

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      document.documentElement.style.removeProperty('--scroll-progress');
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      sectionRefs.current.forEach((sec) => sec?.removeEventListener('scroll', onScroll));
      document.removeEventListener('mouseleave', handleReset);
      window.removeEventListener('blur', handleReset);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative min-h-screen lg:h-screen lg:overflow-hidden">
      <CinematicLogoIntro onRevealStart={() => setIntroRevealed(true)} />

      {/* Stationary fixed canvas — only gradient colors morph smoothly via OKLCH CSS @property */}
      <div
        aria-hidden="true"
        data-slide={activeIndex}
        className="landing-bg pointer-events-none fixed inset-0 -z-10"
      />

      <Navbar />

      {/* Subtle right-side section indicator */}
      <nav
        aria-label="Landing sections"
        className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 xl:flex"
      >
        {PAGE_LABELS.map((label, index) => {
          const active = activeIndex === index;
          return (
            <button
              key={label}
              type="button"
              onClick={() => scrollToSection(index)}
              aria-label={`Jump to ${label}`}
              title={label}
              className="group flex items-center justify-end gap-2 p-1"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  active
                    ? 'h-6 w-2 bg-[var(--btn-bg,var(--accent-strong))] shadow-[0_0_10px_var(--accent-line)] ring-1 ring-[var(--accent-line)]'
                    : 'h-2 w-2 bg-[var(--line-strong)] group-hover:scale-125 group-hover:bg-[var(--brand)]'
                }`}
              />
            </button>
          );
        })}
      </nav>

      <main className={`landing-stage relative z-0 pt-[4.5rem] lg:mt-[4.5rem] lg:pt-0 ${introRevealed ? '' : 'intro-awaiting'}`}>
        <div ref={setRef(0)} data-state={states[0]} className="landing-section">
          <div className="landing-inner">
            <Hero sectionActive={introRevealed && states[0] === 'active'} onAdvancePath={() => scrollToSection(1)} />

            <section>
              <div className="mx-auto grid max-w-[78rem] gap-4 px-5 py-6 sm:px-8 md:grid-cols-3 lg:py-2">
                {PRINCIPLES.map((principle, index) => {
                  const Icon = principle.icon;
                  const delayClass = index === 1 ? 'landing-text-d1' : index === 2 ? 'landing-text-d2' : '';
                  const targetStep = Math.min(PAGE_LABELS.length - 1, index + 1);
                  return (
                    <button
                      key={principle.title}
                      type="button"
                      onClick={() => scrollToSection(targetStep)}
                      data-clip-reveal="up"
                      data-revealed="true"
                      {...cursorCardProps}
                      style={
                        {
                          '--drift-x': `${(index - 1) * -2}px`,
                          '--drift-y': '-2px',
                          '--reveal-delay': index,
                        } as CSSProperties
                      }
                      className="glass-surface press-card cursor-card group flex items-start gap-3 rounded-2xl p-3.5 text-left lg:p-3"
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[color:var(--alpha-border)] bg-surface/80 text-accent-strong transition-colors group-hover:border-[color:var(--alpha-border-strong)]">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className={`landing-text min-w-0 flex-1 ${delayClass}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[0.8125rem] font-medium text-ink">{principle.title}</p>
                          <ArrowRight className="h-3 w-3 shrink-0 text-faint opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-accent-strong group-hover:opacity-100" />
                        </div>
                        <p className="mt-0.5 text-xs leading-snug text-muted">{principle.text}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        <div ref={setRef(1)} data-state={states[1]} className="landing-section">
          <div className="landing-inner">
            <BeforeAfter sectionActive={states[1] === 'active'} onAdvancePath={() => scrollToSection(2)} />
          </div>
        </div>

        <div ref={setRef(2)} data-state={states[2]} className="landing-section">
          <div className="landing-inner">
            <Bento sectionActive={states[2] === 'active'} onAdvancePath={() => scrollToSection(3)} />
          </div>
        </div>

        <div ref={setRef(3)} data-state={states[3]} className="landing-section">
          <div className="landing-inner">
            <section>
              <div className="mx-auto max-w-[78rem] px-5 pt-6 sm:px-8 lg:pt-2">
                <div
                  {...cursorCardProps}
                  data-card-tilted="false"
                  style={{ '--drift-x': '-3px', '--drift-y': '-2px' } as CSSProperties}
                  className="glass-surface cursor-card flex flex-col gap-5 rounded-2xl px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:py-3.5"
                >
                  <div className="landing-text flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-ok" /> Accounts and briefs isolated per user
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-ok" /> Email sent from the server, never simulated
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-ok" /> Light, dark, and system themes
                    </span>
                  </div>
                  <Link to="/workspace?demo=1" className="landing-text landing-text-d1 group inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                    Open a live example
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </section>

            <Closing sectionActive={states[3] === 'active'} onRestartPath={() => scrollToSection(0)} />
            <Footer />
          </div>
        </div>
      </main>
    </div>
  );
}
