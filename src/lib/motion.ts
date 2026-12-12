import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isFocusModeEnabled(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.focusMode === 'true';
}

export function shouldSimplifyMotion(): boolean {
  return prefersReducedMotion() || isFocusModeEnabled();
}

/**
 * Unified BriefReady Motion Design Tokens matching CSS custom properties.
 */
export const MOTION_TOKENS = {
  buttonMs: 140,
  accordionOpenMs: 260,
  accordionCloseMs: 175,
  pageTransitionMs: 300,
  sharedMorphMs: 420,
  textStaggerMs: 50,
  svgPathMs: 650,
  documentAssemblyMs: 760,
} as const;

type ViewTransitionLike = {
  finished?: Promise<void>;
  ready?: Promise<void>;
};

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

/**
 * Wraps a synchronous DOM state change in the View Transitions API for
 * shared-element morphs when supported and motion is enabled.
 */
export function runWithViewTransition(update: () => void): void {
  if (typeof document === 'undefined' || shouldSimplifyMotion()) {
    update();
    return;
  }
  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function') {
    update();
    return;
  }
  try {
    const transition = doc.startViewTransition(() => {
      flushSync(update);
    });
    transition?.ready?.catch(() => undefined);
    transition?.finished?.catch(() => undefined);
  } catch {
    update();
  }
}

/**
 * Spatial depth hierarchy for directional view transitions across BriefReady.
 * Navigating to a higher rank slides forward; returning to a lower rank slides back.
 */
const ROUTE_ORDER: Record<string, number> = {
  '/': 0,
  '/dashboard': 1,
  '/briefs': 2,
  '/drafts': 2.5,
  '/workspace': 3,
  '/proposals': 4,
  '/scope-changes': 5,
  '/timeline': 5.5,
  '/approvals': 6,
  '/client-connect': 6.5,
  '/courtroom': 7,
  '/version-history': 8,
  '/profile': 9,
  '/settings': 10,
  '/whats-new': 11,
};

export type RouteDirection = 'forward' | 'back' | 'neutral';

export function getRouteDirection(fromPath: string, toPath: string): RouteDirection {
  const fromRank = ROUTE_ORDER[fromPath];
  const toRank = ROUTE_ORDER[toPath];
  if (fromRank === undefined || toRank === undefined || fromRank === toRank) return 'neutral';
  return toRank > fromRank ? 'forward' : 'back';
}

let activeMorphBriefId: string | null = null;
let morphClearTimer: number | null = null;

export function setMorphBriefId(briefId: string | null): void {
  activeMorphBriefId = briefId;
  if (morphClearTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(morphClearTimer);
    morphClearTimer = null;
  }
  if (briefId && typeof window !== 'undefined') {
    morphClearTimer = window.setTimeout(() => {
      activeMorphBriefId = null;
      morphClearTimer = null;
    }, 900);
  }
}

export function getMorphBriefId(): string | null {
  return activeMorphBriefId;
}

/**
 * Navigates using the browser View Transitions API for shared-element card->detail morphs
 * when available and motion is enabled, falling back gracefully to immediate routing.
 */
export function navigateWithViewTransition(
  navigate: (to: string) => void,
  to: string,
  morphBriefId?: string,
): void {
  setMorphBriefId(morphBriefId ?? null);

  if (typeof document === 'undefined' || shouldSimplifyMotion()) {
    navigate(to);
    return;
  }

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function') {
    navigate(to);
    return;
  }

  try {
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        navigate(to);
      });
    });
    transition?.ready?.catch(() => undefined);
    transition?.finished
      ?.catch(() => undefined)
      .finally(() => {
        activeMorphBriefId = null;
      });
  } catch {
    navigate(to);
  }
}

let pendingRadialFallback = false;

export function consumeRadialFallback(): boolean {
  const active = pendingRadialFallback;
  pendingRadialFallback = false;
  return active;
}

/**
 * Transitions cleanly between routes or launches workspaces via a radial clip-path mask
 * expanding from the clicked trigger element (View Transitions API + CSS fallback).
 */
export function radialNavigate(
  navigate: (to: string) => void,
  to: string,
  origin?: { clientX?: number; clientY?: number; currentTarget?: EventTarget | null } | HTMLElement | null,
  morphBriefId?: string,
): void {
  setMorphBriefId(morphBriefId ?? null);

  if (typeof document === 'undefined' || shouldSimplifyMotion()) {
    navigate(to);
    return;
  }

  let x = '50vw';
  let y = '50vh';
  const targetEl =
    origin instanceof HTMLElement
      ? origin
      : origin && origin.currentTarget instanceof HTMLElement
        ? origin.currentTarget
        : null;

  if (origin && 'clientX' in origin && typeof origin.clientX === 'number' && typeof origin.clientY === 'number' && (origin.clientX > 0 || origin.clientY > 0)) {
    x = `${Math.round(origin.clientX)}px`;
    y = `${Math.round(origin.clientY)}px`;
  } else if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
    const rect = targetEl.getBoundingClientRect();
    x = `${Math.round(rect.left + rect.width / 2)}px`;
    y = `${Math.round(rect.top + rect.height / 2)}px`;
  }

  const root = document.documentElement;
  root.style.setProperty('--radial-x', x);
  root.style.setProperty('--radial-y', y);

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function') {
    pendingRadialFallback = true;
    navigate(to);
    return;
  }

  root.dataset.transition = 'radial';
  try {
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        navigate(to);
      });
    });
    transition?.ready?.catch(() => undefined);
    transition?.finished
      ?.catch(() => undefined)
      .finally(() => {
        delete root.dataset.transition;
        activeMorphBriefId = null;
      });
  } catch {
    delete root.dataset.transition;
    pendingRadialFallback = true;
    navigate(to);
  }
}

/**
 * Keeps an overlay mounted briefly while playing a fast exit animation
 * (Principle 9: Exit Faster — e.g. 140ms out vs 240ms in), while immediately
 * disabling pointer events during exit so closing layers never block clicks.
 */
export function usePresence(open: boolean, exitMs = 150): { mounted: boolean; state: 'enter' | 'exit' } {
  const [mounted, setMounted] = useState(open);
  const [state, setState] = useState<'enter' | 'exit'>(open ? 'enter' : 'exit');

  useEffect(() => {
    if (open) {
      setMounted(true);
      setState('enter');
      return;
    }
    if (!mounted) return;
    if (prefersReducedMotion() || exitMs <= 0) {
      setMounted(false);
      setState('exit');
      return;
    }
    setState('exit');
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs, mounted]);

  return { mounted, state };
}

/**
 * Triggers a single brief horizontal shake token whenever a new non-empty
 * error message appears (Principle 7: Shake on Error).
 */
export function useShakeOnError(error: string | null | undefined): number {
  const [shakeSeq, setShakeSeq] = useState(0);
  const prevRef = useRef<string | null | undefined>(null);

  useEffect(() => {
    if (error && error !== prevRef.current) {
      setShakeSeq((prev) => prev + 1);
    }
    prevRef.current = error;
  }, [error]);

  return shakeSeq;
}
