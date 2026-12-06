import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'comfortable';

export interface Appearance {
  mode: ThemeMode;
  uiFont: string;
  headingFont: string;
  docFont: string;
  fontSize: number;
  density: Density;
  accent: AccentId;
}

export type AccentId = 'lavender' | 'sage' | 'peach' | 'powder' | 'butter' | 'rose' | 'mono';

export const FONT_OPTIONS = [
  'IBM Plex Sans',
  'Source Serif 4',
  'Oswald',
  'Playfair Display',
  'Inter',
  'Geist',
  'Manrope',
  'DM Sans',
  'Space Grotesk',
  'Instrument Serif',
  'Cormorant Garamond',
  'Lora',
  'Outfit',
  'Plus Jakarta Sans',
  'Sora',
] as const;

export const ACCENTS: { id: AccentId; label: string; swatch: string }[] = [
  { id: 'lavender', label: 'Lavender Bloom', swatch: '#C8B5EB' },
  { id: 'sage', label: 'Sage Studio', swatch: '#C9DFD1' },
  { id: 'peach', label: 'Peach Bloom', swatch: '#F5D6C6' },
  { id: 'powder', label: 'Powder Blue', swatch: '#D5E4F4' },
  { id: 'butter', label: 'Buttercream', swatch: '#F6E8B5' },
  { id: 'rose', label: 'Rose Quartz', swatch: '#F0C7D8' },
  { id: 'mono', label: 'Monochrome', swatch: '#D9D5D2' },
];

const FONT_STACKS: Record<string, string> = {
  'IBM Plex Sans': "'IBM Plex Sans', system-ui, sans-serif",
  'Source Serif 4': "'Source Serif 4', Georgia, serif",
  Oswald: "'Oswald', 'Arial Narrow', sans-serif",
  'Playfair Display': "'Playfair Display', Georgia, serif",
  Inter: "'Inter', system-ui, sans-serif",
  Geist: "'Geist', system-ui, sans-serif",
  Manrope: "'Manrope', system-ui, sans-serif",
  'DM Sans': "'DM Sans', system-ui, sans-serif",
  'Space Grotesk': "'Space Grotesk', system-ui, sans-serif",
  'Instrument Serif': "'Instrument Serif', Georgia, serif",
  'Cormorant Garamond': "'Cormorant Garamond', Georgia, serif",
  Lora: "'Lora', Georgia, serif",
  Outfit: "'Outfit', system-ui, sans-serif",
  'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, sans-serif",
  Sora: "'Sora', system-ui, sans-serif",
};

export const DEFAULT_APPEARANCE: Appearance = {
  mode: 'system',
  uiFont: 'IBM Plex Sans',
  headingFont: 'Playfair Display',
  docFont: 'IBM Plex Sans',
  fontSize: 16,
  density: 'comfortable',
  accent: 'lavender',
};

const STORAGE_KEY = 'briefready:appearance';

function readAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<Appearance>;
    return {
      ...DEFAULT_APPEARANCE,
      ...parsed,
      fontSize: typeof parsed.fontSize === 'number' ? Math.min(19, Math.max(14, parsed.fontSize)) : 16,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const dark = appearance.mode === 'dark' || (appearance.mode === 'system' && prefersDark);

  root.classList.toggle('dark', dark);
  root.dataset.accent = appearance.accent;
  root.style.setProperty('--ui-font', FONT_STACKS[appearance.uiFont] ?? FONT_STACKS['IBM Plex Sans']);
  root.style.setProperty(
    '--heading-font',
    FONT_STACKS[appearance.headingFont] ?? FONT_STACKS['Playfair Display'],
  );
  root.style.setProperty(
    '--doc-font',
    FONT_STACKS[appearance.docFont] ?? FONT_STACKS['IBM Plex Sans'],
  );
  root.style.setProperty('--ui-size', `${appearance.fontSize}px`);
  root.style.setProperty('--space-scale', appearance.density === 'compact' ? '0.84' : '1');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#141020' : '#ECE3FA');
}

interface AppearanceContextValue {
  appearance: Appearance;
  isDark: boolean;
  setAppearance: (patch: Partial<Appearance>) => void;
  resetAppearance: () => void;
  cycleMode: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setState] = useState<Appearance>(() => readAppearance());
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );

  useEffect(() => {
    applyAppearance(appearance);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
    } catch {
      /* storage may be unavailable */
    }
  }, [appearance]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const setAppearance = useCallback((patch: Partial<Appearance>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAppearance = useCallback(() => setState(DEFAULT_APPEARANCE), []);

  const cycleMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      mode: prev.mode === 'light' ? 'dark' : prev.mode === 'dark' ? 'system' : 'light',
    }));
  }, []);

  const isDark = appearance.mode === 'dark' || (appearance.mode === 'system' && systemDark);

  const value = useMemo(
    () => ({ appearance, isDark, setAppearance, resetAppearance, cycleMode }),
    [appearance, isDark, setAppearance, resetAppearance, cycleMode],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error('useAppearance must be used inside AppearanceProvider');
  return context;
}

export function fontStack(name: string): string {
  return FONT_STACKS[name] ?? FONT_STACKS['IBM Plex Sans'];
}
