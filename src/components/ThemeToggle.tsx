import { useAppearance, type ThemeMode } from '../lib/appearance';

const MODE_LABEL: Record<ThemeMode, string> = {
  light: 'Light mode',
  dark: 'Dark mode',
  system: 'System preference',
};

const MODE_SHORT: Record<ThemeMode, string> = {
  light: 'Daylight',
  dark: 'Midnight',
  system: 'Auto',
};

function CelestialOrb({ mode, isDark }: { mode: ThemeMode; isDark: boolean }) {
  if (mode === 'light') {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#fde69a] to-[#e9b949] shadow-[0_0_10px_rgba(233,185,73,0.6)]">
        <svg viewBox="0 0 24 24" className="orbit-slow h-3.5 w-3.5 text-[#5a3d06]" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (mode === 'dark') {
    return (
      <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[#1f1830] ring-1 ring-[var(--brand,#c8b5eb)]/60 shadow-[0_0_12px_rgba(200,181,235,0.45)]">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[var(--brand,#c8b5eb)]" fill="currentColor">
          <path d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z" />
        </svg>
        <span className="twinkle absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--brand,#c8b5eb)]" />
      </span>
    );
  }

  return (
    <span
      className="relative flex h-5 w-5 items-center justify-center rounded-full ring-1 ring-[var(--brand,#c8b5eb)]/70 shadow-[0_0_10px_rgba(200,181,235,0.4)]"
      style={{
        background: isDark
          ? 'linear-gradient(135deg, var(--brand, #c8b5eb) 0%, var(--brand, #c8b5eb) 48%, #211836 52%, #211836 100%)'
          : 'linear-gradient(135deg, #fde69a 0%, #fde69a 48%, var(--brand, #c8b5eb) 52%, var(--accent-strong, #4e3485) 100%)',
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-white/90 shadow-xs" />
    </span>
  );
}

/**
 * Celestial eclipse theme switcher cycling Light -> Dark -> System.
 * Renders as a sky-horizon capsule or an icon-only orb in collapsed layouts.
 */
export function ThemeToggle({ compact = false, iconOnly = false }: { compact?: boolean; iconOnly?: boolean }) {
  const { appearance, isDark, cycleMode } = useAppearance();
  const mode = appearance.mode;
  const index = mode === 'light' ? 0 : mode === 'dark' ? 1 : 2;

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={cycleMode}
        className="icon-btn relative h-9 w-9 overflow-hidden border-[color:var(--accent-line)] bg-[var(--surface-2)] hover:border-[#c8b5eb]"
        aria-label={`${MODE_LABEL[mode]}. Activate to switch theme.`}
        title={`${MODE_LABEL[mode]} — click to change`}
      >
        <CelestialOrb mode={mode} isDark={isDark} />
      </button>
    );
  }

  const skyBackground =
    mode === 'light'
      ? 'linear-gradient(110deg, var(--surface) 0%, var(--surface-2) 55%, #f6e8b5 100%)'
      : mode === 'dark'
        ? 'linear-gradient(110deg, #191427 0%, #271f3c 60%, #372b54 100%)'
        : 'linear-gradient(110deg, #f6e8b5 0%, var(--brand, #c8b5eb) 50%, #251d3a 100%)';

  return (
    <button
      type="button"
      onClick={cycleMode}
      className={`group relative inline-flex items-center gap-2 rounded-full border border-[color:var(--accent-line)] bg-surface text-muted shadow-[0_2px_10px_-6px_var(--accent-tint)] transition-all hover:border-[var(--brand,#c8b5eb)] ${
        compact ? 'p-1' : 'p-1 pr-1.5'
      }`}
      aria-label={`${MODE_LABEL[mode]}. Activate to switch theme.`}
      title={`${MODE_LABEL[mode]} — click to cycle Daylight / Midnight / Auto`}
    >
      <span
        className="relative flex h-7 w-[4.35rem] items-center overflow-hidden rounded-full border border-black/5 px-1 transition-all duration-300"
        style={{ background: skyBackground }}
      >
        {/* Subtle star dots visible in dark & auto modes */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-2 top-1.5 h-1 w-1 rounded-full bg-[var(--brand,#c8b5eb)] transition-opacity duration-300 ${
            mode === 'light' ? 'opacity-0' : 'twinkle opacity-85'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 right-3 h-0.5 w-0.5 rounded-full bg-white transition-opacity duration-300 ${
            mode === 'light' ? 'opacity-0' : 'opacity-70'
          }`}
        />

        {/* Sliding celestial orb */}
        <span
          className="relative z-10 flex h-5 w-5 items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${index * 1.38}rem)` }}
        >
          <CelestialOrb mode={mode} isDark={isDark} />
        </span>

        {/* Track phase markers */}
        <span
          aria-hidden="true"
          className="pointer-events-none ml-auto flex items-center gap-1.5 pr-1 opacity-55"
        >
          <span className={`h-1 w-1 rounded-full transition-colors ${index === 0 ? 'bg-transparent' : 'bg-[var(--brand,#c8b5eb)]'}`} />
          <span className={`h-1 w-1 rounded-full transition-colors ${index === 2 ? 'bg-transparent' : 'bg-[var(--brand,#c8b5eb)]'}`} />
        </span>
      </span>

      {!compact && (
        <span className="pr-1.5 text-[11px] font-medium tracking-tight text-ink">
          {MODE_SHORT[mode]}
        </span>
      )}

      {!compact && (
        <span className="sr-only" aria-live="polite">
          {isDark ? 'Dark appearance active' : 'Light appearance active'}
        </span>
      )}
    </button>
  );
}
