import { Check, RotateCcw, Type, X } from 'lucide-react';
import { useEffect } from 'react';
import { Wordmark } from './Brand';
import {
  ACCENTS,
  FONT_OPTIONS,
  fontStack,
  useAppearance,
  type Appearance,
  type ThemeMode,
} from '../lib/appearance';

const MODES: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

const FONT_ROLES: { key: keyof Pick<Appearance, 'uiFont' | 'headingFont' | 'docFont'>; label: string; sample: string }[] = [
  { key: 'uiFont', label: 'Interface', sample: 'Clear project briefs' },
  { key: 'headingFont', label: 'Headings', sample: 'Clarity, by design' },
  { key: 'docFont', label: 'Generated brief', sample: 'Deliverables and scope' },
];

export function AppearanceControls() {
  const { appearance, setAppearance, resetAppearance } = useAppearance();

  return (
    <div className="space-y-7">
      <section>
        <h3 className="text-sm font-medium text-ink">Appearance</h3>
        <p className="hint mt-1">Both themes are designed independently — pick what suits the light in your room.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {MODES.map((mode) => {
            const active = appearance.mode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setAppearance({ mode: mode.id })}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-3 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'border-accent-line bg-accent-tint text-accent-strong'
                    : 'border-line bg-surface text-muted hover:border-linestrong hover:text-ink'
                }`}
              >
                <span className="flex items-center justify-between">
                  {mode.label}
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
                <span
                  className="mt-2 block h-8 rounded-md border border-line"
                  style={{ background: mode.id === 'dark' ? '#141020' : mode.id === 'light' ? '#ECE3FA' : 'linear-gradient(100deg,#ECE3FA 44%,#C8B5EB 50%,#141020 56%)' }}
                />
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
          <Type className="h-4 w-4 text-accent" /> Typography
        </h3>
        <div className="mt-3 space-y-3.5">
          {FONT_ROLES.map((role) => (
            <div key={role.key}>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`font-${role.key}`} className="text-xs font-medium text-muted">
                  {role.label}
                </label>
                <span className="truncate text-[11px] text-faint" style={{ fontFamily: fontStack(appearance[role.key]) }}>
                  {appearance[role.key]}
                </span>
              </div>
              <select
                id={`font-${role.key}`}
                value={appearance[role.key]}
                onChange={(event) => setAppearance({ [role.key]: event.target.value })}
                style={{ fontFamily: fontStack(appearance[role.key]) }}
                className="select mt-1.5 !py-2 text-sm"
              >
                {FONT_OPTIONS.map((font) => (
                  <option key={font} value={font} style={{ fontFamily: fontStack(font) }}>
                    {font}
                  </option>
                ))}
              </select>
              <p
                className="mt-1.5 truncate text-[13px] text-ink/80"
                style={{ fontFamily: fontStack(appearance[role.key]) }}
              >
                {role.sample}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between">
          <label htmlFor="font-size" className="text-sm font-medium text-ink">
            Font size
          </label>
          <span className="rounded-md border border-line bg-surface2 px-2 py-0.5 font-mono text-[11px] text-muted">
            {appearance.fontSize}px
          </span>
        </div>
        <input
          id="font-size"
          type="range"
          min={14}
          max={19}
          step={1}
          value={appearance.fontSize}
          onChange={(event) => setAppearance({ fontSize: Number(event.target.value) })}
          className="mt-3 w-full accent-[var(--accent-strong)]"
        />
      </section>

      <section>
        <h3 className="text-sm font-medium text-ink">Workspace density</h3>
        <div className="mt-2.5 inline-flex rounded-full border border-line bg-surface2 p-1">
          {(['comfortable', 'compact'] as const).map((density) => (
            <button
              key={density}
              type="button"
              onClick={() => setAppearance({ density })}
              aria-pressed={appearance.density === density}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-all ${
                appearance.density === density ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]' : 'text-muted'
              }`}
            >
              {density}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-medium text-ink">Accent palette</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {ACCENTS.map((accent) => {
            const active = appearance.accent === accent.id;
            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => setAppearance({ accent: accent.id })}
                aria-pressed={active}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                  active ? 'border-accent-line bg-accent-tint text-ink' : 'border-line text-muted hover:border-linestrong'
                }`}
              >
                <span
                  className="h-5 w-5 shrink-0 rounded-full border border-black/10"
                  style={{ background: accent.swatch }}
                />
                <span className="truncate">{accent.label}</span>
                {active && <Check className="ml-auto h-3 w-3 shrink-0 text-accent-strong" />}
              </button>
            );
          })}
        </div>
      </section>

      <button type="button" onClick={resetAppearance} className="btn btn-secondary btn-sm w-full">
        <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
      </button>
    </div>
  );
}

export function AppearancePreview() {
  const { appearance } = useAppearance();
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <Wordmark className="h-5" />
        <span className="h-2 w-2 rounded-full bg-accent" />
      </div>
      <div className="space-y-2.5 px-4 py-5">
        <p className="eyebrow">Live preview</p>
        <p className="text-lg leading-tight text-ink" style={{ fontFamily: fontStack(appearance.headingFont) }}>
          Clarity is a kindness.
        </p>
        <p className="text-xs leading-relaxed text-muted" style={{ fontFamily: fontStack(appearance.uiFont) }}>
          Everything on this page follows the fonts, size, density, and accent you choose.
        </p>
        <span className="inline-flex rounded-full bg-[var(--btn-bg,var(--accent-strong))] px-3 py-1.5 text-[11px] font-medium text-[var(--btn-ink,var(--on-accent))]">
          Create brief
        </span>
      </div>
    </div>
  );
}

export function AppearanceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-[rgba(20,16,32,0.4)] backdrop-blur-sm">
      <button type="button" aria-label="Close appearance studio" className="absolute inset-0 cursor-default" onClick={onClose} />
      <aside
        className="slide-panel relative flex h-full w-full max-w-[26rem] flex-col border-l border-line bg-canvas/85 backdrop-blur-2xl"
        aria-label="Appearance studio"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line bg-surface/60 px-5 py-5 backdrop-blur-xl">
          <div>
            <p className="eyebrow">Appearance studio</p>
            <h2 className="mt-1 text-2xl text-ink">Make it yours.</h2>
            <p className="mt-1 text-xs text-muted">Changes apply instantly and are remembered on this device.</p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close appearance studio">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6">
          <AppearancePreview />
          <AppearanceControls />
        </div>
      </aside>
    </div>
  );
}
