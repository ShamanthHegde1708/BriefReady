import { Check, ChevronDown, MousePointer2, PenTool, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CURSOR_COLORS,
  CURSOR_SIZES,
  CURSOR_STYLES,
  useAppearance,
  type CursorStyleId,
} from '../lib/appearance';
import { CrosshairGlyph, PenGlyph, PencilGlyph, QuillGlyph } from './CustomCursor';

function StylePreview({ id }: { id: CursorStyleId }) {
  if (id === 'pen') return <PenGlyph className="h-5 w-5" />;
  if (id === 'pencil') return <PencilGlyph className="h-5 w-5" />;
  if (id === 'quill') return <QuillGlyph className="h-5 w-5" />;
  if (id === 'crosshair') return <CrosshairGlyph className="h-5 w-5" />;
  if (id === 'nib') {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="h-4 w-4 rounded-full border border-[color:var(--cursor-accent,var(--accent-strong))] bg-[color:var(--cursor-tint,var(--brand))]/25" />
        <span className="absolute h-2.5 w-2.5 rotate-45 rounded-[2px] border border-[color:var(--surface)] bg-[color:var(--cursor-accent,var(--ink))]" />
      </span>
    );
  }
  if (id === 'ring') {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="h-4 w-4 rounded-full border-2 border-[color:var(--cursor-accent,var(--ink))]" />
        <span className="absolute h-1.5 w-1.5 rounded-full bg-[color:var(--cursor-accent,var(--ink))]" />
      </span>
    );
  }
  if (id === 'spotlight') {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="h-5 w-5 rounded-full border border-[color:var(--cursor-accent,var(--accent-strong))]/45 bg-[color:var(--cursor-tint,var(--brand))]/50" />
        <span className="absolute h-1.5 w-1.5 rounded-full bg-[color:var(--cursor-accent,var(--ink))]" />
      </span>
    );
  }
  return <MousePointer2 className="h-4 w-4 text-muted" />;
}

export function CursorControls() {
  const { appearance, setAppearance } = useAppearance();
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const styleRef = useRef<HTMLDivElement | null>(null);
  const colorRef = useRef<HTMLDivElement | null>(null);

  const isSystem = appearance.cursorStyle === 'system';
  const activeStyle = CURSOR_STYLES.find((s) => s.id === appearance.cursorStyle) ?? CURSOR_STYLES[0];
  const activeColor = CURSOR_COLORS.find((c) => c.id === appearance.cursorColor) ?? CURSOR_COLORS[0];

  useEffect(() => {
    if (!styleMenuOpen && !colorMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (styleRef.current && !styleRef.current.contains(target)) setStyleMenuOpen(false);
      if (colorRef.current && !colorRef.current.contains(target)) setColorMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStyleMenuOpen(false);
        setColorMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [styleMenuOpen, colorMenuOpen]);

  const toggles: {
    key: 'cursorRing' | 'cursorRipple' | 'cursorTilt';
    label: string;
  }[] = [
    { key: 'cursorRing', label: 'Attached circle' },
    { key: 'cursorRipple', label: 'Click ripple' },
    { key: 'cursorTilt', label: 'Card hover tilt' },
  ];

  return (
    <div className="space-y-3.5">
      {/* Cursor style dropdown */}
      <div ref={styleRef} className="relative">
        <span className="block text-xs font-medium text-muted">Cursor style</span>
        <button
          type="button"
          onClick={() => {
            setColorMenuOpen(false);
            setStyleMenuOpen((prev) => !prev);
          }}
          aria-expanded={styleMenuOpen}
          aria-haspopup="listbox"
          className="mt-1.5 flex w-full items-center gap-2.5 rounded-xl border border-linestrong bg-surface px-3 py-2 text-left transition-colors hover:border-accent-line"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface2/80">
            <StylePreview id={activeStyle.id} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-ink">{activeStyle.label}</span>
            <span className="block text-[10px] text-faint">{activeStyle.note}</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${styleMenuOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {styleMenuOpen && (
          <ul
            role="listbox"
            aria-label="Cursor style options"
            className="pop-in absolute inset-x-0 top-full z-30 mt-1.5 max-h-64 space-y-0.5 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-14px_rgba(24,18,40,0.32)]"
          >
            {CURSOR_STYLES.map((item) => {
              const active = appearance.cursorStyle === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      setAppearance({ cursorStyle: item.id });
                      setStyleMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active ? 'bg-accent-tint text-ink' : 'text-muted hover:bg-surface2/70 hover:text-ink'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface2/80">
                      <StylePreview id={item.id} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium leading-tight text-ink">{item.label}</span>
                      <span className="block text-[10px] leading-tight text-faint">{item.note}</span>
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-accent-strong" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={isSystem ? 'pointer-events-none opacity-45' : undefined}>
        <div className="space-y-3.5">
          {/* Ink color dropdown */}
          <div ref={colorRef} className="relative">
            <span className="block text-xs font-medium text-muted">Ink color</span>
            <button
              type="button"
              onClick={() => {
                setStyleMenuOpen(false);
                setColorMenuOpen((prev) => !prev);
              }}
              aria-expanded={colorMenuOpen}
              aria-haspopup="listbox"
              className="mt-1.5 flex w-full items-center gap-2 rounded-xl border border-linestrong bg-surface px-3 py-2 text-left transition-colors hover:border-accent-line"
            >
              <span
                className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                style={{ background: activeColor.swatch }}
              />
              <span className="min-w-0 flex-1 text-xs font-medium text-ink">{activeColor.label}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-200 ${colorMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {colorMenuOpen && (
              <ul
                role="listbox"
                aria-label="Cursor ink color options"
                className="pop-in absolute inset-x-0 top-full z-30 mt-1.5 space-y-0.5 rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-14px_rgba(24,18,40,0.32)]"
              >
                {CURSOR_COLORS.map((color) => {
                  const active = appearance.cursorColor === color.id;
                  return (
                    <li key={color.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setAppearance({ cursorColor: color.id });
                          setColorMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                          active ? 'bg-accent-tint text-ink' : 'text-muted hover:bg-surface2/70 hover:text-ink'
                        }`}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                          style={{ background: color.swatch }}
                        />
                        <span className="flex-1 text-xs font-medium text-ink">{color.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-accent-strong" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Size selector */}
          <div>
            <span className="block text-xs font-medium text-muted">Size</span>
            <div className="mt-1.5 grid w-full grid-cols-3 gap-1 rounded-xl border border-line bg-surface2 p-1">
              {CURSOR_SIZES.map((size) => {
                const active = appearance.cursorSize === size.id;
                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => setAppearance({ cursorSize: size.id })}
                    aria-pressed={active}
                    className={`min-w-0 rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-all active:scale-[0.96] ${
                      active ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {size.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {toggles.map((toggle) => {
            const on = appearance[toggle.key];
            return (
              <button
                key={toggle.key}
                type="button"
                onClick={() => setAppearance({ [toggle.key]: !on })}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all active:scale-[0.97] ${
                  on
                    ? 'border-accent-line bg-accent-tint text-accent-strong'
                    : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${on ? 'bg-accentstrong' : 'bg-linestrong'}`} />
                {toggle.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CursorCustomizerButton() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="icon-btn"
        aria-label="Customize cursor"
        aria-expanded={open}
        title="Customize cursor"
      >
        <PenTool className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Cursor options"
          className="pop-in absolute right-0 top-11 z-50 w-[min(21.5rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface/95 p-4 shadow-[0_24px_48px_-20px_rgba(24,18,40,0.35)] backdrop-blur-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow !text-[0.6rem]">Cursor studio</p>
              <p className="text-xs font-medium text-ink">Choose your writing cursor</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="icon-btn !h-7 !w-7"
              aria-label="Close cursor options"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <CursorControls />
        </div>
      )}
    </div>
  );
}
