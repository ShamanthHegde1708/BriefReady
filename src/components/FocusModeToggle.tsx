import { useEffect, useRef, useState } from 'react';
import { useAppearance } from '../lib/appearance';

interface FocusModeToggleProps {
  compact?: boolean;
  showLabel?: boolean;
  className?: string;
}

/**
 * Toolbar & drawer toggle for Focus / Simple mode featuring an Eye SVG that
 * visibly blinks whenever clicked (including when activating Focus Mode).
 */
export function FocusModeToggle({ compact = false, showLabel = false, className = '' }: FocusModeToggleProps) {
  const { appearance, setAppearance } = useAppearance();
  const active = appearance.focusMode;
  const [blinking, setBlinking] = useState(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerBlink = () => {
    setBlinking(false);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    rafRef.current = requestAnimationFrame(() => {
      setBlinking(true);
      timerRef.current = window.setTimeout(() => setBlinking(false), 320);
    });
  };

  const handleToggle = () => {
    triggerBlink();
    setAppearance({ focusMode: !active });
  };

  const label = active ? 'Focus mode on — click for full motion' : 'Focus / Simple mode — reduce distractions';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={active}
      aria-label={label}
      title={label}
      data-testid="focus-mode-toggle"
      className={`${
        compact && !showLabel
          ? `inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
              active
                ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-ink'
                : 'border-[color:var(--alpha-border)] bg-surface2/80 text-muted hover:border-[color:var(--alpha-border-hover)] hover:text-ink'
            }`
          : `inline-flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-all ${
              active
                ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-ink'
                : 'border-[color:var(--alpha-border)] bg-surface2/80 text-muted hover:border-[color:var(--alpha-border-hover)] hover:text-ink'
            }`
      } press-target ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0"
      >
        <g
          className={`focus-eye-lid ${blinking ? 'is-blinking' : ''}`}
          data-blinking={blinking ? 'true' : 'false'}
          onAnimationEnd={() => setBlinking(false)}
        >
          <path d="M2.25 12s3.5-6.25 9.75-6.25S21.75 12 21.75 12s-3.5 6.25-9.75 6.25S2.25 12 2.25 12Z" />
          <circle cx="12" cy="12" r="2.75" fill={active ? 'currentColor' : 'none'} />
          {active && <circle cx="12" cy="12" r="1.15" fill="var(--surface)" stroke="none" />}
        </g>
      </svg>
      {showLabel && <span>{active ? 'Focus on' : 'Focus mode'}</span>}
    </button>
  );
}
