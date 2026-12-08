import type { PointerEvent } from 'react';

export function shouldAnimateCursor(): boolean {
  if (typeof window === 'undefined') return false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return !reducedMotion && !coarsePointer;
}

export function handleCardPointerMove(e: PointerEvent<HTMLElement>) {
  if (e.pointerType === 'touch' || !shouldAnimateCursor()) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  const rx = (nx - 0.5) * 2;
  const ry = (ny - 0.5) * 2;

  el.style.setProperty('--card-mx', `${(nx * 100).toFixed(1)}%`);
  el.style.setProperty('--card-my', `${(ny * 100).toFixed(1)}%`);
  el.style.setProperty('--card-rx', rx.toFixed(3));
  el.style.setProperty('--card-ry', ry.toFixed(3));
  el.style.setProperty('--card-active', '1');
}

export function handleCardPointerLeave(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--card-rx', '0');
  el.style.setProperty('--card-ry', '0');
  el.style.setProperty('--card-active', '0');
}

export const cursorCardProps = {
  onPointerMove: handleCardPointerMove,
  onPointerLeave: handleCardPointerLeave,
};
