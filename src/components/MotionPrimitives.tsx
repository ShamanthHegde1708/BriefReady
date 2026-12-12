import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { MOTION_TOKENS, shouldSimplifyMotion } from '../lib/motion';

/**
 * Smoothly rolls numeric values from the previous value to the target value
 * using requestAnimationFrame and cleanly cancelling overlapping updates.
 */
export function RollingNumber({
  value,
  durationMs = 420,
  padZero = 0,
  suffix = '',
  className = '',
}: {
  value: number;
  durationMs?: number;
  padZero?: number;
  suffix?: string;
  className?: string;
}) {
  const target = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) return;

    if (shouldSimplifyMotion() || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  const formatted = padZero > 0 ? String(display).padStart(padZero, '0') : String(display);
  return (
    <span className={`tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * Animated SVG checkmark whose stroke draws smoothly in on mount
 * (Principle 8: Draw the Check).
 */
export function AnimatedCheck({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 13l4 4L19 7" className="draw-check-path" />
    </svg>
  );
}

/**
 * Accessible, selectable staggered text reveal supporting word-level hero headings
 * and line-level progressive disclosures without causing layout shifts.
 */
export function StaggerText({
  text,
  as: Tag = 'span',
  mode = 'word',
  staggerMs = MOTION_TOKENS.textStaggerMs,
  delayMs = 0,
  className = '',
  tokenClassName = '',
}: {
  text: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
  mode?: 'word' | 'line';
  staggerMs?: number;
  delayMs?: number;
  className?: string;
  tokenClassName?: string;
}) {
  const parts =
    mode === 'line'
      ? text.split('\n')
      : text.split(/(\s+)/);

  let stepIdx = 0;
  return (
    <Tag className={className} aria-label={text}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {parts.map((part, idx) => {
          if (mode === 'word' && /^\s+$/.test(part)) {
            return ' ';
          }
          const currentStep = stepIdx++;
          return (
            <span
              key={`tok-${idx}`}
              style={
                {
                  '--word-delay': `${delayMs + Math.min(currentStep, 14) * staggerMs}ms`,
                } as CSSProperties
              }
              className={`stagger-text-token ${mode === 'line' ? 'block' : 'inline-block'} ${tokenClassName}`}
            >
              {part}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}

/**
 * Keyboard-accessible Grid-row Accordion Morph with smooth height transition
 * and intentionally snappier closing than opening.
 */
export function AccordionMorph({
  title,
  badge,
  defaultOpen = false,
  headerClassName = '',
  className = '',
  children,
}: {
  title: ReactNode;
  badge?: ReactNode;
  defaultOpen?: boolean;
  headerClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-surface ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-surface2/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent-line)] ${headerClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink">
          {title}
          {badge}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-faint transition-transform duration-200 ${
            open ? 'rotate-180 text-accent-strong' : ''
          }`}
          aria-hidden="true"
        />
      </button>
      <div id={contentId} className="accordion-grid" data-open={open ? 'true' : 'false'}>
        <div className="accordion-inner">{children}</div>
      </div>
    </div>
  );
}

/**
 * Smoothly cross-morphs between two icon states (e.g. Copy <-> Check, Menu <-> X).
 */
export function MorphIcon({
  active,
  inactive,
  activeIcon,
  className = 'h-3.5 w-3.5',
}: {
  active: boolean;
  inactive: ReactNode;
  activeIcon: ReactNode;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${className}`} aria-hidden="true">
      <span
        data-morph-slot="inactive"
        className={`inline-flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-75 -rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100'
        }`}
      >
        {inactive}
      </span>
      <span
        data-morph-slot="active"
        className={`absolute inset-0 inline-flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'scale-100 rotate-0 opacity-100' : 'scale-75 rotate-45 opacity-0'
        }`}
      >
        {activeIcon}
      </span>
    </span>
  );
}

/**
 * Animated tabbed pill switcher with smooth sliding active indicator background.
 */
export function AnimatedTabBar<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  asButtons = false,
  className = '',
}: {
  tabs: Array<{
    id: T;
    label: string;
    badge?: ReactNode;
    ariaLabel?: string;
  }>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  asButtons?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; top: number; height: number } | null>(null);

  useEffect(() => {
    const updateIndicator = () => {
      const btn = btnRefs.current[value];
      const container = containerRef.current;
      if (!btn || !container) return;
      if (btn.offsetWidth > 0) {
        setIndicator({
          left: btn.offsetLeft,
          width: btn.offsetWidth,
          top: btn.offsetTop,
          height: btn.offsetHeight,
        });
      }
    };
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [value, tabs.length]);

  return (
    <div
      ref={containerRef}
      role={asButtons ? undefined : 'tablist'}
      aria-label={ariaLabel}
      className={`relative inline-flex flex-wrap items-center rounded-full border border-[color:var(--alpha-border)] bg-surface2 p-1 ${className}`}
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full bg-surface shadow-[0_1px_4px_rgba(20,16,36,0.12)] transition-[left,top,width,height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            left: `${indicator.left}px`,
            top: `${indicator.top}px`,
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
          }}
        />
      )}
      {tabs.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role={asButtons ? undefined : 'tab'}
            aria-selected={asButtons ? undefined : active}
            aria-pressed={asButtons ? active : undefined}
            aria-label={item.ariaLabel}
            onClick={() => onChange(item.id)}
            className={`relative z-10 inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
              active ? 'text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
            {item.badge !== undefined && item.badge}
          </button>
        );
      })}
    </div>
  );
}

const NARROW_LOWER = 'iltfr';
const WIDE_LOWER = 'mw';
const MID_LOWER = 'acehnorsuvxz';
const NARROW_UPPER = 'ILT';
const WIDE_UPPER = 'MW';
const MID_UPPER = 'ABCDEFGHKNOPQRSUVXYZ';
const DIGIT_GLYPHS = '2356789';
const SCRAMBLE_KEEP_RE = /[\s.,!?;:'"()—–\-/&·…\u2018\u2019\u201C\u201D]/;

interface ScrambleSlot {
  target: string;
  preGlyph: string;
  midGlyph: string;
  resolveAt: number;
}

function deterministicGlyph(ch: string, index: number, salt: number): string {
  if (SCRAMBLE_KEEP_RE.test(ch)) return ch;
  const seed = index * 31 + salt * 17 + ch.charCodeAt(0);
  if (ch >= 'A' && ch <= 'Z') {
    const pool = NARROW_UPPER.includes(ch)
      ? NARROW_UPPER
      : WIDE_UPPER.includes(ch)
        ? WIDE_UPPER
        : MID_UPPER;
    return pool[seed % pool.length];
  }
  if (ch >= 'a' && ch <= 'z') {
    const pool = NARROW_LOWER.includes(ch)
      ? NARROW_LOWER
      : WIDE_LOWER.includes(ch)
        ? WIDE_LOWER
        : MID_LOWER;
    return pool[seed % pool.length];
  }
  if (ch >= '0' && ch <= '9') {
    return DIGIT_GLYPHS[seed % DIGIT_GLYPHS.length];
  }
  return ch;
}

function buildScramblePlan(target: string): ScrambleSlot[] {
  const len = Math.max(1, target.length);
  const slots: ScrambleSlot[] = [];
  for (let i = 0; i < target.length; i += 1) {
    const ch = target[i];
    const basePos = (i + 1) / len;
    // Start partially legible (~34% characters already legible) while decoding progressively left-to-right
    const startClear = SCRAMBLE_KEEP_RE.test(ch) || (i * 7 + target.length) % 3 === 0;
    const stagger = ((i * 5) % 4) * 0.02;
    const resolveAt = startClear ? 0 : Math.min(0.98, 0.14 + basePos * 0.78 + stagger);
    slots.push({
      target: ch,
      preGlyph: startClear ? ch : deterministicGlyph(ch, i, 1),
      midGlyph: startClear ? ch : deterministicGlyph(ch, i, 3),
      resolveAt,
    });
  }
  return slots;
}

function computeScrambleSlices(slots: ScrambleSlot[], progress: number): {
  prefix: string;
  frontier: string;
  tail: string;
} {
  let prefix = '';
  let frontier = '';
  let tail = '';
  let enteredWave = false;
  let frontierActiveCount = 0;

  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i];
    if (progress >= slot.resolveAt) {
      if (!enteredWave) {
        prefix += slot.target;
      } else {
        tail += slot.target;
      }
      continue;
    }

    enteredWave = true;
    if (progress >= slot.resolveAt - 0.16 && frontierActiveCount < 2) {
      frontier += slot.midGlyph;
      frontierActiveCount += 1;
    } else if (frontierActiveCount > 0) {
      tail += slot.preGlyph;
    } else {
      frontier += slot.preGlyph;
      frontierActiveCount += 1;
    }
  }

  return { prefix, frontier, tail };
}

/**
 * Smooth Landing-Only Text Scramble Reveal:
 * Starts partially scrambled with width-matched deterministic glyphs, updates text nodes
 * directly in requestAnimationFrame (zero mid-animation React re-renders), and resolves
 * calmly left-to-right without layout shift or rapid character flickering.
 */
export function TextScramble({
  text,
  as: Tag = 'span',
  active = true,
  triggerOnView = true,
  once = true,
  durationMs = 580,
  delayMs = 0,
  inheritColor = false,
  className = '',
}: {
  text: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
  active?: boolean;
  triggerOnView?: boolean;
  once?: boolean;
  durationMs?: number;
  delayMs?: number;
  inheritColor?: boolean;
  className?: string;
}) {
  const elRef = useRef<HTMLElement | null>(null);
  const prefixRef = useRef<HTMLSpanElement | null>(null);
  const frontierRef = useRef<HTMLSpanElement | null>(null);
  const tailRef = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState<boolean>(() => !triggerOnView);
  const completedTextRef = useRef<string | null>(null);
  const [isScrambling, setIsScrambling] = useState(false);

  const plan = useMemo(() => buildScramblePlan(text), [text]);
  const initialSlices = useMemo(() => computeScrambleSlices(plan, 0), [plan]);

  useEffect(() => {
    if (!triggerOnView || shouldSimplifyMotion()) {
      setInView(true);
      return;
    }
    const node = elRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          if (once) observer.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [triggerOnView, once]);

  useEffect(() => {
    if (
      !text ||
      durationMs <= 0 ||
      shouldSimplifyMotion() ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      completedTextRef.current = text;
      setIsScrambling(false);
      return;
    }

    if (!active || !inView) {
      setIsScrambling(false);
      return;
    }

    if (once && completedTextRef.current === text) {
      setIsScrambling(false);
      return;
    }

    let rafId = 0;
    let delayTimer = 0;
    let settleGuardTimer = 0;
    let cancelled = false;
    let settled = false;
    let lastTick = 0;
    let lastRendered = '';
    const stepMs = 42;

    const finish = () => {
      if (cancelled || settled) return;
      settled = true;
      completedTextRef.current = text;
      setIsScrambling(false);
    };

    const startScramble = () => {
      if (cancelled || settled) return;
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setIsScrambling(true);

      const applySlices = (progress: number) => {
        const next = computeScrambleSlices(plan, progress);
        const signature = `${next.prefix}\u0000${next.frontier}\u0000${next.tail}`;
        if (signature === lastRendered) return;
        lastRendered = signature;
        if (prefixRef.current) prefixRef.current.textContent = next.prefix;
        if (frontierRef.current) frontierRef.current.textContent = next.frontier;
        if (tailRef.current) tailRef.current.textContent = next.tail;
      };

      const loop = (now: number) => {
        if (cancelled || settled) return;
        const elapsed = Math.max(0, now - startTime);
        const linear = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - linear, 1.7);

        if (linear >= 1) {
          finish();
          return;
        }

        if (now - lastTick >= stepMs) {
          lastTick = now;
          applySlices(eased);
        }
        rafId = window.requestAnimationFrame(loop);
      };

      rafId = window.requestAnimationFrame(loop);
      settleGuardTimer = window.setTimeout(finish, durationMs + 140);
    };

    if (delayMs > 0) {
      delayTimer = window.setTimeout(startScramble, delayMs);
    } else {
      startScramble();
    }

    return () => {
      cancelled = true;
      if (delayTimer) window.clearTimeout(delayTimer);
      if (settleGuardTimer) window.clearTimeout(settleGuardTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (!settled) {
        setIsScrambling(false);
      }
    };
  }, [text, plan, active, inView, once, durationMs, delayMs]);

  return (
    <Tag
      ref={elRef as never}
      className={className}
      aria-label={text}
    >
      {!isScrambling ? (
        text
      ) : (
        <>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true" data-scramble-visual="true" className="select-text">
            <span ref={prefixRef}>{initialSlices.prefix}</span>
            <span
              ref={frontierRef}
              className={inheritColor ? 'scramble-inherit-glyph' : 'scramble-active-glyph'}
            >
              {initialSlices.frontier}
            </span>
            <span ref={tailRef} className={inheritColor ? 'opacity-75' : 'opacity-65'}>
              {initialSlices.tail}
            </span>
          </span>
        </>
      )}
    </Tag>
  );
}

const seenKineticKeys = new Set<string>();

export function clearKineticHeadingHistory(): void {
  seenKineticKeys.clear();
}

function recordKineticKey(key: string): void {
  if (seenKineticKeys.size >= 240) {
    const first = seenKineticKeys.values().next().value;
    if (first) seenKineticKeys.delete(first);
  }
  seenKineticKeys.add(key);
}

function charTypingDelay(ch: string, baseMs: number, index: number): number {
  if (ch === ' ') return Math.max(8, Math.round(baseMs * 0.58));
  if (/[.,!?;:—–\-]/.test(ch)) return Math.round(baseMs * 1.45);
  const cadenceVariance = ((index * 7) % 5) - 2;
  return Math.max(10, Math.round(baseMs + cadenceVariance));
}

/**
 * Kinetic Typography Typing Reveal (Main Application Headings):
 * Reveals primary page/panel headings naturally character-by-character with a subtle
 * cursor that exits smoothly on completion, zero layout jump, and visit-aware deduplication
 * so tab switches or revisits never replay unnecessarily.
 */
export function KineticHeading({
  text,
  as: Tag = 'span',
  triggerOnView = true,
  maxDurationMs = 660,
  delayMs = 0,
  visitKey,
  oncePerSession = true,
  className = '',
}: {
  text: string;
  as?: 'span' | 'h1' | 'h2' | 'h3';
  triggerOnView?: boolean;
  maxDurationMs?: number;
  delayMs?: number;
  visitKey?: string;
  oncePerSession?: boolean;
  className?: string;
}) {
  const elRef = useRef<HTMLElement | null>(null);
  const typedRef = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState<boolean>(() => !triggerOnView);
  const [phase, setPhase] = useState<'done' | 'typing' | 'settling'>('done');
  const completedTextRef = useRef<string | null>(null);

  const routeKey =
    visitKey ?? `${typeof window !== 'undefined' ? window.location.pathname : ''}::${text}`;

  useEffect(() => {
    if (!triggerOnView || shouldSimplifyMotion()) {
      setInView(true);
      return;
    }
    const node = elRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [triggerOnView, routeKey]);

  useEffect(() => {
    if (!text || shouldSimplifyMotion() || typeof window === 'undefined') {
      completedTextRef.current = text;
      setPhase('done');
      return;
    }

    if (!inView) {
      return;
    }

    if (
      completedTextRef.current === text ||
      (oncePerSession && seenKineticKeys.has(routeKey))
    ) {
      setPhase('done');
      return;
    }

    let stepTimer = 0;
    let settleTimer = 0;
    let delayTimer = 0;
    let cancelled = false;
    let settled = false;
    let index = 0;

    const len = text.length;
    const baseMs = Math.max(11, Math.min(24, maxDurationMs / Math.max(6, len)));

    const finish = () => {
      if (cancelled || settled) return;
      settled = true;
      completedTextRef.current = text;
      if (oncePerSession) recordKineticKey(routeKey);
      setPhase('settling');
      settleTimer = window.setTimeout(() => {
        if (!cancelled) setPhase('done');
      }, 170);
    };

    const tick = () => {
      if (cancelled || settled) return;
      index += 1;
      if (typedRef.current) {
        typedRef.current.textContent = text.slice(0, index);
      }
      if (index >= len) {
        finish();
        return;
      }
      const nextDelay = charTypingDelay(text[index] ?? '', baseMs, index);
      stepTimer = window.setTimeout(tick, nextDelay);
    };

    const startTyping = () => {
      if (cancelled || settled) return;
      setPhase('typing');
      stepTimer = window.setTimeout(tick, 14);
    };

    if (delayMs > 0) {
      delayTimer = window.setTimeout(startTyping, delayMs);
    } else {
      startTyping();
    }

    return () => {
      cancelled = true;
      if (delayTimer) window.clearTimeout(delayTimer);
      if (stepTimer) window.clearTimeout(stepTimer);
      if (settleTimer) window.clearTimeout(settleTimer);
      if (!settled) {
        setPhase('done');
      }
    };
  }, [text, routeKey, inView, maxDurationMs, delayMs, oncePerSession]);

  return (
    <Tag ref={elRef as never} className={className} aria-label={text}>
      {phase === 'done' ? (
        text
      ) : (
        <span className="relative inline-block max-w-full align-baseline">
          <span aria-hidden="true" className="invisible pointer-events-none select-none">
            {text}
          </span>
          <span aria-hidden="true" data-kinetic-typing="true" className="absolute inset-0 select-text">
            <span ref={typedRef}>{phase === 'settling' ? text : ''}</span>
            <span
              className={`kinetic-typing-caret ${phase === 'settling' ? 'kinetic-typing-caret-done' : ''}`}
            />
          </span>
        </span>
      )}
    </Tag>
  );
}
