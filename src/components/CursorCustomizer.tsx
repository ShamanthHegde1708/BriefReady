import { MousePointer2, PenTool, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CURSOR_COLORS,
  CURSOR_SIZES,
  CURSOR_STYLES,
  useAppearance,
  type CursorColorId,
  type CursorStyleId,
} from '../lib/appearance';
import { CrosshairGlyph, PenGlyph, PencilGlyph, QuillGlyph } from './CustomCursor';
import { DropdownSelect, type DropdownOption } from './DropdownSelect';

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
  const isSystem = appearance.cursorStyle === 'system';

  const styleOptions = useMemo<DropdownOption<CursorStyleId>[]>(
    () =>
      CURSOR_STYLES.map((item) => ({
        value: item.id,
        label: item.label,
        description: item.note,
        preview: <StylePreview id={item.id} />,
      })),
    [],
  );

  const colorOptions = useMemo<DropdownOption<CursorColorId>[]>(
    () =>
      CURSOR_COLORS.map((color) => ({
        value: color.id,
        label: color.label,
        preview: (
          <span
            className="h-3.5 w-3.5 rounded-full border border-black/15"
            style={{ background: color.swatch }}
          />
        ),
      })),
    [],
  );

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
      <div>
        <span className="mb-1.5 block text-xs font-medium text-muted">Cursor style</span>
        <DropdownSelect
          ariaLabel="Cursor style options"
          value={appearance.cursorStyle}
          options={styleOptions}
          onChange={(next) => setAppearance({ cursorStyle: next })}
          size="md"
          searchable={false}
        />
      </div>

      <div className={isSystem ? 'pointer-events-none opacity-45' : undefined}>
        <div className="space-y-3.5">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted">Ink color</span>
            <DropdownSelect
              ariaLabel="Cursor ink color options"
              value={appearance.cursorColor}
              options={colorOptions}
              onChange={(next) => setAppearance({ cursorColor: next })}
              disabled={isSystem}
              size="sm"
              searchable={false}
            />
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
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-dropdown-portal="true"]')) return;
      if (wrapRef.current && !wrapRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.querySelector('[data-dropdown-portal="true"]')) return;
        setOpen(false);
      }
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
