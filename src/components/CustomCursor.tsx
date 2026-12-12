import { useEffect, useRef } from 'react';
import { useAppearance } from '../lib/appearance';

type CursorMode = 'default' | 'pointer' | 'card' | 'hidden';

const POINTER_SELECTOR = 'a, button, [role="button"], summary, label[for], [data-cursor="pointer"]';
const CARD_SELECTOR = '.cursor-card, .paper-sheet, .card, .panel, .interactive-card';
const TEXT_INPUT_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
const SURFACE_GLOW_SELECTOR = '.card, .panel, .interactive-card';

export function PenGlyph({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g stroke="var(--surface)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M2.5 2.5 L11.2 5.4 L5.4 11.2 Z" />
        <path d="M10.8 5.2 L12.6 7 L7 12.6 L5.2 10.8 Z" />
        <path d="M12.1 6.5 L27.8 22.2 C28.8 23.2 28.8 24.8 27.8 25.8 L25.8 27.8 C24.8 28.8 23.2 28.8 22.2 27.8 L6.5 12.1 Z" />
      </g>

      <path
        d="M12.1 6.5 L27.8 22.2 C28.8 23.2 28.8 24.8 27.8 25.8 L25.8 27.8 C24.8 28.8 23.2 28.8 22.2 27.8 L6.5 12.1 Z"
        fill="var(--cursor-accent, var(--accent-strong))"
        stroke="var(--ink)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M13 8.8 L25.4 21.2"
        stroke="var(--surface)"
        strokeOpacity="0.45"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M10.8 5.2 L12.6 7 L7 12.6 L5.2 10.8 Z"
        fill="var(--cursor-tint, var(--brand))"
        stroke="var(--ink)"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 2.5 L11.2 5.4 L5.4 11.2 Z"
        fill="var(--elevated)"
        stroke="var(--ink)"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <line x1="2.7" y1="2.7" x2="6.9" y2="6.9" stroke="var(--ink)" strokeWidth="0.95" strokeLinecap="round" />
      <circle cx="7.2" cy="7.2" r="0.95" fill="var(--cursor-accent, var(--accent-strong))" />
      <circle cx="2.5" cy="2.5" r="0.9" fill="var(--cursor-accent, var(--accent-strong))" />
    </svg>
  );
}

export function PencilGlyph({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g stroke="var(--surface)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M2.5 2.5 L10.2 5.2 L5.2 10.2 Z" />
        <path d="M10.2 5.2 L25 20 L20 25 L5.2 10.2 Z" />
        <path d="M25 20 L27.9 22.9 C28.8 23.8 28.8 25.2 27.9 26.1 L26.1 27.9 C25.2 28.8 23.8 28.8 22.9 27.9 L20 25 Z" />
      </g>
      <path
        d="M25 20 L27.9 22.9 C28.8 23.8 28.8 25.2 27.9 26.1 L26.1 27.9 C25.2 28.8 23.8 28.8 22.9 27.9 L20 25 Z"
        fill="var(--rose)"
        stroke="var(--ink)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M23.3 18.3 L25.2 20.2 L20.2 25.2 L18.3 23.3 Z"
        fill="var(--surface-2)"
        stroke="var(--ink)"
        strokeWidth="1.05"
      />
      <path
        d="M10.2 5.2 L23.3 18.3 L18.3 23.3 L5.2 10.2 Z"
        fill="var(--cursor-accent, var(--accent-strong))"
        stroke="var(--ink)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <line x1="8.8" y1="8.8" x2="20.4" y2="20.4" stroke="var(--surface)" strokeOpacity="0.4" strokeWidth="1" />
      <path
        d="M2.5 2.5 L10.2 5.2 L5.2 10.2 Z"
        fill="var(--peach)"
        stroke="var(--ink)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M2.5 2.5 L5.6 3.7 L3.7 5.6 Z" fill="var(--ink)" />
    </svg>
  );
}

export function QuillGlyph({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g stroke="var(--surface)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        <path d="M2.5 2.5 C8 4 17.5 6 24.5 13 C28.2 16.7 28.5 23 26.5 27.5 C21.5 26 16.5 23.5 12.5 19.5 C7.5 14.5 5 8.5 2.5 2.5 Z" />
      </g>
      <path
        d="M2.5 2.5 C8.5 4.2 17.2 6.4 24 13.2 C27.8 17 28 22.8 26.2 27.2 C21.4 25.8 16.6 23.2 12.8 19.4 C7.8 14.4 5 8.6 2.5 2.5 Z"
        fill="var(--cursor-tint, var(--brand))"
        stroke="var(--ink)"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 2.5 Q14 13.5 25.5 26.5"
        stroke="var(--cursor-accent, var(--accent-strong))"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M12.5 9.5 L16 7.5 M16.5 13.5 L21 11.2 M11.5 14.5 L9.5 11.5"
        stroke="var(--ink)"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="2.5" cy="2.5" r="1.2" fill="var(--cursor-accent, var(--accent-strong))" />
    </svg>
  );
}

export function CrosshairGlyph({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <g stroke="var(--surface)" strokeWidth="3.2" strokeLinecap="round">
        <line x1="14" y1="3" x2="14" y2="9.5" />
        <line x1="14" y1="18.5" x2="14" y2="25" />
        <line x1="3" y1="14" x2="9.5" y2="14" />
        <line x1="18.5" y1="14" x2="25" y2="14" />
      </g>
      <g stroke="var(--cursor-accent, var(--ink))" strokeWidth="1.75" strokeLinecap="round">
        <line x1="14" y1="3" x2="14" y2="9.5" />
        <line x1="14" y1="18.5" x2="14" y2="25" />
        <line x1="3" y1="14" x2="9.5" y2="14" />
        <line x1="18.5" y1="14" x2="25" y2="14" />
      </g>
      <circle cx="14" cy="14" r="2.1" fill="var(--cursor-accent, var(--accent-strong))" stroke="var(--surface)" strokeWidth="1.2" />
    </svg>
  );
}

export function CustomCursor() {
  const { appearance } = useAppearance();
  const coreRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const rippleRef = useRef<HTMLDivElement | null>(null);

  const enabled = !appearance.focusMode && appearance.cursorStyle !== 'system';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const canHover = window.matchMedia('(hover: hover)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrowViewport = window.innerWidth < 768;
    const root = document.documentElement;
    if (!finePointer || !canHover || reducedMotion || appearance.focusMode || narrowViewport) {
      root.classList.remove('has-custom-cursor');
      return;
    }

    if (enabled) {
      root.classList.add('has-custom-cursor');
    } else {
      root.classList.remove('has-custom-cursor');
    }

    const core = coreRef.current;
    const ring = ringRef.current;
    const ripple = rippleRef.current;

    let visible = false;
    let pressed = false;
    let mode: CursorMode = 'default';
    let lastShowCore: string | null = null;
    let lastShowRing: string | null = null;
    let lastMode: string | null = null;
    let lastPressed: string | null = null;

    let mouseX = -100;
    let mouseY = -100;
    let surfaceRaf = 0;
    let activeSurface: HTMLElement | null = null;
    let activeRect: DOMRect | null = null;
    let activeMagnet: HTMLElement | null = null;
    let magnetRect: DOMRect | null = null;
    let lastTarget: EventTarget | null = null;

    const clearMagnet = () => {
      if (!activeMagnet) return;
      activeMagnet.style.setProperty('--mag-x', '0px');
      activeMagnet.style.setProperty('--mag-y', '0px');
      activeMagnet = null;
      magnetRect = null;
    };

    const clearSurface = () => {
      clearMagnet();
      if (!activeSurface) return;
      activeSurface.style.setProperty('--surface-active', '0');
      activeSurface.style.setProperty('--surface-rx', '0');
      activeSurface.style.setProperty('--surface-ry', '0');
      activeSurface = null;
      activeRect = null;
    };

    const syncSurfaceAndAmbient = () => {
      surfaceRaf = 0;

      // Update ambient backdrop element directly (never root <html>) to avoid whole-DOM style recalc
      const ambient = document.querySelector('.app-ambient-bg') as HTMLElement | null;
      if (ambient) {
        const w = Math.max(window.innerWidth, 1);
        const h = Math.max(window.innerHeight, 1);
        ambient.style.setProperty('--pointer-x', `${((mouseX / w) * 100).toFixed(1)}%`);
        ambient.style.setProperty('--pointer-y', `${((mouseY / h) * 100).toFixed(1)}%`);
      }

      // Magnetic attraction on primary CTA buttons (desktop fine-pointer only)
      const magnetCandidate =
        lastTarget instanceof Element ? (lastTarget.closest('.btn-primary:not(:disabled)') as HTMLElement | null) : null;
      if (magnetCandidate !== activeMagnet) {
        clearMagnet();
        activeMagnet = magnetCandidate;
        magnetRect = activeMagnet ? activeMagnet.getBoundingClientRect() : null;
      }
      if (activeMagnet && magnetRect && magnetRect.width && magnetRect.height) {
        const dx = (mouseX - (magnetRect.left + magnetRect.width / 2)) / (magnetRect.width / 2);
        const dy = (mouseY - (magnetRect.top + magnetRect.height / 2)) / (magnetRect.height / 2);
        const mx = Math.max(-1, Math.min(1, dx)) * 4.5;
        const my = Math.max(-1, Math.min(1, dy)) * 3.5;
        activeMagnet.style.setProperty('--mag-x', `${mx.toFixed(2)}px`);
        activeMagnet.style.setProperty('--mag-y', `${my.toFixed(2)}px`);
      }

      const candidate =
        lastTarget instanceof Element ? (lastTarget.closest(SURFACE_GLOW_SELECTOR) as HTMLElement | null) : null;
      const resolved =
        candidate && !candidate.classList.contains('cursor-card') && !candidate.classList.contains('cursor-glow')
          ? candidate
          : null;

      if (resolved !== activeSurface) {
        if (activeSurface) {
          activeSurface.style.setProperty('--surface-active', '0');
          activeSurface.style.setProperty('--surface-rx', '0');
          activeSurface.style.setProperty('--surface-ry', '0');
        }
        activeSurface = resolved;
        activeRect = activeSurface ? activeSurface.getBoundingClientRect() : null;
      }
      if (!activeSurface || !activeRect || !activeRect.width || !activeRect.height) return;

      const nx = Math.max(0, Math.min(1, (mouseX - activeRect.left) / activeRect.width));
      const ny = Math.max(0, Math.min(1, (mouseY - activeRect.top) / activeRect.height));
      activeSurface.style.setProperty('--surface-mx', `${(nx * 100).toFixed(1)}%`);
      activeSurface.style.setProperty('--surface-my', `${(ny * 100).toFixed(1)}%`);
      activeSurface.style.setProperty('--surface-rx', ((nx - 0.5) * 2).toFixed(2));
      activeSurface.style.setProperty('--surface-ry', ((ny - 0.5) * 2).toFixed(2));
      activeSurface.style.setProperty('--surface-active', '1');
    };

    const invalidateRect = () => {
      if (activeSurface) activeRect = activeSurface.getBoundingClientRect();
      if (activeMagnet) magnetRect = activeMagnet.getBoundingClientRect();
    };

    const applyMode = (nextMode: CursorMode, nextPressed: boolean, nextVisible: boolean) => {
      if (!core || !ring) return;
      const showCore = enabled && nextVisible && nextMode !== 'hidden' ? 'true' : 'false';
      const showRing = enabled && nextVisible && nextMode !== 'hidden' && appearance.cursorRing ? 'true' : 'false';
      const pressedStr = nextPressed ? 'true' : 'false';

      if (showCore !== lastShowCore) {
        core.dataset.visible = showCore;
        lastShowCore = showCore;
      }
      if (showRing !== lastShowRing) {
        ring.dataset.visible = showRing;
        lastShowRing = showRing;
      }
      if (nextMode !== lastMode) {
        core.dataset.mode = nextMode;
        ring.dataset.mode = nextMode;
        lastMode = nextMode;
      }
      if (pressedStr !== lastPressed) {
        core.dataset.pressed = pressedStr;
        ring.dataset.pressed = pressedStr;
        lastPressed = pressedStr;
      }
    };

    const detectMode = (target: EventTarget | null): CursorMode => {
      if (!(target instanceof Element)) return 'default';
      if (target.closest(TEXT_INPUT_SELECTOR)) return 'hidden';
      if (target.closest(POINTER_SELECTOR)) return 'pointer';
      if (target.closest(CARD_SELECTOR)) return 'card';
      return 'default';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        visible = false;
        clearSurface();
        applyMode('hidden', false, false);
        return;
      }
      mouseX = e.clientX;
      mouseY = e.clientY;
      lastTarget = e.target;
      visible = true;

      // Update cursor position immediately with zero frame delay
      if (enabled && core && ring) {
        const transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
        core.style.transform = transform;
        if (appearance.cursorRing) ring.style.transform = transform;
      }

      mode = detectMode(e.target);
      applyMode(mode, pressed, visible);

      if (!surfaceRaf) {
        surfaceRaf = window.requestAnimationFrame(syncSurfaceAndAmbient);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      pressed = true;
      mode = detectMode(e.target);
      applyMode(mode, pressed, visible);

      if (enabled && appearance.cursorRipple && ripple && mode !== 'hidden') {
        ripple.style.left = `${mouseX}px`;
        ripple.style.top = `${mouseY}px`;
        const ringEl = ripple.firstElementChild as HTMLElement | null;
        if (ringEl && typeof ringEl.animate === 'function') {
          ringEl.getAnimations?.().forEach((anim) => anim.cancel());
          ringEl.animate(
            [
              { opacity: 0.78, transform: 'scale(0.5)' },
              { opacity: 0, transform: 'scale(1.75)' },
            ],
            { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' },
          );
        }
      }
    };

    const onPointerUp = () => {
      pressed = false;
      applyMode(mode, pressed, visible);
    };

    const onHide = () => {
      visible = false;
      pressed = false;
      clearSurface();
      applyMode(mode, false, false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('scroll', invalidateRect, { passive: true });
    window.addEventListener('resize', invalidateRect, { passive: true });
    document.addEventListener('mouseleave', onHide);
    window.addEventListener('blur', onHide);

    return () => {
      if (surfaceRaf) window.cancelAnimationFrame(surfaceRaf);
      clearSurface();
      root.classList.remove('has-custom-cursor');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', invalidateRect);
      window.removeEventListener('resize', invalidateRect);
      document.removeEventListener('mouseleave', onHide);
      window.removeEventListener('blur', onHide);
    };
  }, [enabled, appearance.cursorRing, appearance.cursorRipple]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="custom-cursor-layer" data-style={appearance.cursorStyle}>
      <div ref={rippleRef} className="custom-cursor-ripple">
        <span className="custom-cursor-ripple-ring" />
      </div>
      <div ref={ringRef} className="custom-cursor-ring" data-visible="false" data-mode="default" data-pressed="false">
        <span className="custom-cursor-ring-inner" />
      </div>
      <div ref={coreRef} className="custom-cursor-core" data-visible="false" data-mode="default" data-pressed="false">
        {appearance.cursorStyle === 'pen' ? (
          <span className="custom-cursor-pen">
            <PenGlyph className="h-[27px] w-[27px]" />
          </span>
        ) : appearance.cursorStyle === 'pencil' ? (
          <span className="custom-cursor-pen">
            <PencilGlyph className="h-[27px] w-[27px]" />
          </span>
        ) : appearance.cursorStyle === 'quill' ? (
          <span className="custom-cursor-pen">
            <QuillGlyph className="h-[28px] w-[28px]" />
          </span>
        ) : appearance.cursorStyle === 'crosshair' ? (
          <span className="custom-cursor-crosshair">
            <CrosshairGlyph className="h-[24px] w-[24px]" />
          </span>
        ) : appearance.cursorStyle === 'nib' ? (
          <span className="custom-cursor-nib" />
        ) : (
          <span className="custom-cursor-dot" />
        )}
      </div>
    </div>
  );
}
