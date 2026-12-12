import { useEffect, useState, type CSSProperties } from 'react';
import { Wordmark } from './Brand';

export const INTRO_SESSION_KEY = 'briefready:intro-played';

function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readHasPlayed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markHasPlayed(): void {
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    /* ignore private storage restrictions */
  }
}

export function shouldPlayLogoIntro(): boolean {
  const focusMode =
    typeof document !== 'undefined' && document.documentElement.dataset.focusMode === 'true';
  return !readHasPlayed() && !isReducedMotion() && !focusMode;
}

export interface CinematicLogoIntroProps {
  onRevealStart?: () => void;
  onComplete?: () => void;
}

/**
 * Full-screen dark entrance overlay displaying the centered BriefReady logo
 * over an ambient OKLCH glow, expanding outward via a radial mask to reveal
 * the landing page once per browser session.
 */
export function CinematicLogoIntro({ onRevealStart, onComplete }: CinematicLogoIntroProps) {
  const [phase, setPhase] = useState<'hold' | 'reveal' | 'done'>(() => {
    if (!shouldPlayLogoIntro()) {
      markHasPlayed();
      return 'done';
    }
    return 'hold';
  });

  useEffect(() => {
    if (phase === 'done') {
      onRevealStart?.();
      onComplete?.();
      return;
    }

    let cancelled = false;
    let revealTimer = 0;
    let finishTimer = 0;

    const minHold = new Promise<void>((resolve) => {
      revealTimer = window.setTimeout(resolve, 340);
    });

    const fontsReady =
      typeof document !== 'undefined' && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready.then(() => undefined).catch(() => undefined),
            new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
          ])
        : Promise.resolve();

    Promise.all([minHold, fontsReady]).then(() => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        setPhase('reveal');
        onRevealStart?.();
        finishTimer = window.setTimeout(() => {
          if (cancelled) return;
          markHasPlayed();
          setPhase('done');
          onComplete?.();
        }, 940);
      });
    });

    return () => {
      cancelled = true;
      if (revealTimer) window.clearTimeout(revealTimer);
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      data-testid="cinematic-logo-intro"
      data-phase={phase}
      style={
        {
          '--surface': '#251d3a',
          '--accent': 'var(--brand, #c8b5eb)',
          '--ink': '#f5f0fc',
        } as CSSProperties
      }
      className="intro-overlay pointer-events-none fixed inset-0 z-[80] flex items-center justify-center overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="intro-portal-ring pointer-events-none absolute h-32 w-32 rounded-full sm:h-40 sm:w-40"
      />

      <div className="intro-logo-wrap relative flex items-center justify-center rounded-2xl border border-[oklch(100%_0_0_/_14%)] bg-[oklch(22%_0.04_285_/_62%)] px-6 py-4 backdrop-blur-xl shadow-[0_24px_60px_-16px_oklch(65%_0.18_290_/_38%)] sm:rounded-3xl sm:px-8 sm:py-5">
        <Wordmark className="h-8 sm:h-11" />
      </div>
    </div>
  );
}
