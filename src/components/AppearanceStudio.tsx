import { Check, Eye, PanelLeft, PanelTop, PenTool, Plus, RotateCcw, Sparkles, Trash2, Type, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Wordmark } from './Brand';
import { CursorControls } from './CursorCustomizer';
import { DropdownSelect, type DropdownOption } from './DropdownSelect';
import { ConfirmDeleteModal } from './ui';
import { usePresence } from '../lib/motion';
import {
  ACCENTS,
  FONT_OPTIONS,
  WORKSPACE_PERSONALITIES,
  fontStack,
  useAppearance,
  type Appearance,
  type RadiusMode,
  type ThemeMode,
} from '../lib/appearance';

const MODES: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

const RADIUS_MODES: { id: RadiusMode; label: string }[] = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'structured', label: 'Balanced' },
  { id: 'rounded', label: 'Rounded' },
];

const FONT_ROLES: { key: keyof Pick<Appearance, 'uiFont' | 'headingFont' | 'docFont'>; label: string; sample: string }[] = [
  { key: 'uiFont', label: 'Interface', sample: 'Clear project briefs' },
  { key: 'headingFont', label: 'Headings', sample: 'Clarity, by design' },
  { key: 'docFont', label: 'Generated brief', sample: 'Deliverables and scope' },
];

function PersonalitySection() {
  const {
    appearance,
    customPersonalities,
    applyPersonality,
    saveCustomPersonality,
    deleteCustomPersonality,
  } = useAppearance();
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const allPersonalities = [...WORKSPACE_PERSONALITIES, ...customPersonalities];

  const handleSaveCustom = () => {
    if (!customName.trim()) return;
    saveCustomPersonality(customName);
    setCustomName('');
    setCreatingCustom(false);
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
          <Sparkles className="h-4 w-4 text-accent" /> Workspace Personalities
        </h3>
        {appearance.personality === 'custom' && (
          <span className="rounded-full border border-line bg-surface2 px-2 py-0.5 text-[10px] font-medium text-muted">
            Custom
          </span>
        )}
      </div>
      <p className="hint mt-1">
        One click changes the entire workspace — typography, colours, cursor, background, spacing and corners.
      </p>

      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {allPersonalities.map((preset) => {
          const active = appearance.personality === preset.id;
          const { preview } = preset;
          return (
            <div key={preset.id} className="relative">
              <button
                type="button"
                onClick={() => applyPersonality(preset.id)}
                aria-pressed={active}
                className={`group relative flex w-full flex-col overflow-hidden border p-3 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                  active
                    ? 'border-[color:var(--accent-strong)] ring-2 ring-[color:var(--accent-line)] shadow-md'
                    : 'border-black/10 hover:border-black/25 dark:border-white/10'
                }`}
                style={{
                  background: preview.bg,
                  borderRadius: preview.radius,
                }}
              >
                {/* Mini layout wireframe */}
                <div
                  className="grid w-full grid-cols-[1.15rem_1fr] gap-1.5 p-2"
                  style={{
                    background: preview.frame,
                    borderRadius: preview.radius,
                  }}
                >
                  <div
                    className="h-12 w-full"
                    style={{ background: preview.sidebar, borderRadius: preview.radius }}
                  />
                  <div className="grid grid-rows-[0.95rem_1fr] gap-1.5">
                    <div
                      className="w-full"
                      style={{ background: preview.card, borderRadius: preview.radius }}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <div
                        className="h-full w-full"
                        style={{ background: preview.card, borderRadius: preview.radius }}
                      />
                      <div
                        className="h-full w-full"
                        style={{ background: preview.card, borderRadius: preview.radius }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium leading-tight" style={{ color: preview.ink }}>
                      {preset.title}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] leading-snug" style={{ color: preview.muted }}>
                      {preset.traits}
                    </p>
                  </div>
                  {active && (
                    <span
                      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                      style={{ background: preview.ink, color: preview.bg }}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
              </button>

              {preset.custom && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ id: preset.id, title: preset.title })}
                  aria-label={`Delete ${preset.title}`}
                  title={`Delete ${preset.title}`}
                  className="absolute right-2 top-2 rounded-full p-1 opacity-70 transition-opacity hover:opacity-100"
                  style={{ background: preview.bg, color: preview.ink }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3">
        {creatingCustom ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface2/70 p-2.5">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveCustom()}
              placeholder="Name your personality (e.g. Sunset Studio)…"
              aria-label="Custom personality name"
              maxLength={32}
              className="input !py-1.5 text-xs flex-1 min-w-[10rem]"
              autoFocus
            />
            <button
              type="button"
              onClick={handleSaveCustom}
              disabled={!customName.trim()}
              className="btn btn-primary btn-sm"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingCustom(false);
                setCustomName('');
              }}
              className="btn btn-ghost btn-sm"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCreatingCustom(true)}
            className="btn btn-soft btn-sm w-full"
          >
            <Plus className="h-3.5 w-3.5" /> Save current setup as custom personality
          </button>
        )}
      </div>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteCustomPersonality(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title="Delete custom personality?"
        description="This removes your saved workspace personality preset from this browser."
        itemName={deleteTarget?.title}
        consequence="Any built-in personalities will remain available. This cannot be undone."
        confirmLabel="Delete preset"
        cancelLabel="Keep preset"
      />
    </section>
  );
}

export function AppearanceControls({ showFocusToggle = true }: { showFocusToggle?: boolean } = {}) {
  const fontOptions = useMemo<DropdownOption[]>(
    () =>
      FONT_OPTIONS.map((font) => ({
        value: font,
        label: font,
        style: { fontFamily: fontStack(font) },
      })),
    [],
  );

  const { appearance, setAppearance, resetAppearance } = useAppearance();

  return (
    <div className="space-y-4">
      {showFocusToggle && (
        <section className="rounded-2xl border border-line bg-surface2/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
                <Eye className="h-4 w-4 text-accent" /> Focus / Simple mode
              </h3>
              <p className="hint mt-1">
                Clean minimal surfaces with fewer transitions and zero cursor distractions.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={appearance.focusMode}
              onClick={() => setAppearance({ focusMode: !appearance.focusMode })}
              className={`btn btn-sm shrink-0 ${appearance.focusMode ? 'btn-primary' : 'btn-secondary'}`}
            >
              {appearance.focusMode ? 'Simple on' : 'Enable simple'}
            </button>
          </div>
        </section>
      )}

      <div className="rounded-2xl border border-line bg-surface2/55 p-4">
        <PersonalitySection />
      </div>

      <section className="rounded-2xl border border-line bg-surface2/55 p-4">
        <h3 className="text-sm font-medium text-ink">Palette &amp; mode</h3>
        <p className="hint mt-0.5">Adjust light/dark mode and accent palette individually.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {MODES.map((mode) => {
            const active = appearance.mode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setAppearance({ mode: mode.id })}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'border-accent-line bg-accent-tint text-accent-strong'
                    : 'border-line bg-surface text-muted hover:border-linestrong hover:text-ink'
                }`}
              >
                <span className="flex items-center justify-between gap-1.5">
                  <span className="truncate">{mode.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {ACCENTS.map((accent) => {
            const active = appearance.accent === accent.id;
            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => setAppearance({ accent: accent.id })}
                aria-label={accent.label}
                aria-pressed={active}
                title={accent.label}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'border-accent-line bg-accent-tint text-ink'
                    : 'border-line bg-surface/80 text-muted hover:border-linestrong hover:text-ink'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                    style={{ background: accent.swatch }}
                  />
                  <span className="truncate">{accent.label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-accent-strong" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface2/55 p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
          <Type className="h-4 w-4 text-accent" /> Typography &amp; scale
        </h3>
        <div className="mt-3 space-y-3">
          {FONT_ROLES.map((role) => (
            <div key={role.key}>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={`font-${role.key}`} className="text-xs font-medium text-muted">
                  {role.label}
                </label>
                <span
                  className="truncate text-[11px] text-faint"
                  style={{ fontFamily: fontStack(appearance[role.key]) }}
                >
                  {role.sample}
                </span>
              </div>
              <DropdownSelect
                id={`font-${role.key}`}
                value={appearance[role.key]}
                options={fontOptions}
                onChange={(next) => setAppearance({ [role.key]: next })}
                triggerStyle={{ fontFamily: fontStack(appearance[role.key]) }}
                size="sm"
                searchable
                searchPlaceholder="Search fonts…"
                className="mt-1.5"
              />
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-line pt-3.5">
          <div className="flex items-center justify-between">
            <label htmlFor="font-size" className="text-xs font-medium text-ink">
              Font size
            </label>
            <span className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">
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
            className="mt-2.5 w-full accent-[var(--accent-strong)]"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-surface2/55 p-4">
        <div>
          <h3 className="text-sm font-medium text-ink">Navigation bar position</h3>
          <p className="hint mt-0.5">Anchor links along the top edge or left sidebar.</p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {[
              { id: 'top' as const, label: 'Top bar', icon: PanelTop },
              { id: 'side' as const, label: 'Left sidebar', icon: PanelLeft },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = appearance.navLayout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppearance({ navLayout: opt.id })}
                  aria-pressed={active}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-accent-line bg-accent-tint text-accent-strong'
                      : 'border-line bg-surface text-muted hover:border-linestrong hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-ink">Workspace density</h3>
          <div className="mt-1.5 grid w-full grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
            {(['comfortable', 'compact'] as const).map((density) => (
              <button
                key={density}
                type="button"
                onClick={() => setAppearance({ density })}
                aria-pressed={appearance.density === density}
                className={`min-w-0 truncate rounded-lg px-3 py-1.5 text-center text-xs font-medium capitalize transition-colors ${
                  appearance.density === density
                    ? 'bg-surface2 text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {density}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-ink">Corners</h3>
          <div className="mt-1.5 grid w-full grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1">
            {RADIUS_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAppearance({ radiusMode: item.id })}
                aria-pressed={appearance.radiusMode === item.id}
                className={`min-w-0 truncate rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors ${
                  appearance.radiusMode === item.id
                    ? 'bg-surface2 text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface2/55 p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
          <PenTool className="h-4 w-4 text-accent" /> Cursor
        </h3>
        <p className="hint mt-0.5 mb-3">Choose a pen, pencil, quill, ring, or spotlight cursor.</p>
        <CursorControls />
      </section>

      <button type="button" onClick={resetAppearance} className="btn btn-secondary btn-sm w-full">
        <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
      </button>
    </div>
  );
}

export function AppearancePreview() {
  const { appearance, customPersonalities } = useAppearance();
  const activePreset = [...WORKSPACE_PERSONALITIES, ...customPersonalities].find(
    (p) => p.id === appearance.personality,
  );
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <Wordmark className="h-5" />
        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-muted">
          <span className="h-2 w-2 rounded-full bg-accent" />
          {activePreset ? activePreset.title : 'Custom'}
        </span>
      </div>
      <div className="space-y-2.5 px-4 py-5">
        <p className="eyebrow">Live preview</p>
        <p className="text-lg leading-tight text-ink" style={{ fontFamily: fontStack(appearance.headingFont) }}>
          Your projects. Your clarity. Your workspace.
        </p>
        <p className="text-xs leading-relaxed text-muted" style={{ fontFamily: fontStack(appearance.uiFont) }}>
          Everything on this page follows the personality, fonts, size, density, and cursor you choose.
        </p>
        <span className="inline-flex rounded-full bg-[var(--btn-bg,var(--accent-strong))] px-3 py-1.5 text-[11px] font-medium text-[var(--btn-ink,var(--on-accent))]">
          Create brief
        </span>
      </div>
    </div>
  );
}

export function AppearanceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mounted, state: presenceState } = usePresence(open, 145);
  const isExiting = presenceState === 'exit';
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('[data-dropdown-portal="true"]')) return;
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!mounted) return null;

  return (
    <div
      aria-hidden={isExiting ? true : undefined}
      className={`fixed inset-0 z-[75] flex justify-end bg-[rgba(20,16,32,0.4)] backdrop-blur-sm ${
        isExiting ? 'backdrop-exit pointer-events-none' : 'backdrop-enter'
      }`}
    >
      <button type="button" aria-label="Close appearance studio" className="absolute inset-0 cursor-default" onClick={onClose} />
      <aside
        className={`relative flex h-full w-full max-w-[26rem] flex-col border-l border-[color:var(--alpha-border)] bg-canvas/85 backdrop-blur-2xl ${
          isExiting ? 'drawer-right-exit' : 'drawer-right-enter'
        }`}
        aria-label={isExiting ? undefined : 'Personalities and cursor studio'}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line bg-surface/60 px-5 py-5 backdrop-blur-xl">
          <div>
            <p className="eyebrow">Personalities &amp; Cursor</p>
            <h2 className="mt-1 text-2xl text-ink">Style &amp; pointer.</h2>
            <p className="mt-1 text-xs text-muted">Pick a curated workspace personality and customize your cursor.</p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close personalities and cursor studio">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 py-6">
          <PersonalitySection />

          <section className="border-t border-line pt-6">
            <h3 className="flex items-center gap-2 text-sm font-medium text-ink">
              <PenTool className="h-4 w-4 text-accent" /> Cursor
            </h3>
            <p className="hint mt-1">Pick a pen, pencil, quill, ring, or highlighter cursor and customize its options.</p>
            <div className="mt-3">
              <CursorControls />
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
