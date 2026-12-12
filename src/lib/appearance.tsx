import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'comfortable';
export type RadiusMode = 'sharp' | 'structured' | 'rounded';
export type MotionMode = 'expressive' | 'calm';
export type NavLayout = 'top' | 'side';
export type AccentId =
  | 'lavender'
  | 'sage'
  | 'peach'
  | 'powder'
  | 'butter'
  | 'rose'
  | 'mono'
  | 'navy'
  | 'paper'
  | 'charcoal';
export type PersonalityId =
  | 'minimalist'
  | 'creative'
  | 'professional'
  | 'dreamer'
  | 'academic'
  | 'focused';
export type CursorStyleId =
  | 'pen'
  | 'pencil'
  | 'quill'
  | 'crosshair'
  | 'nib'
  | 'ring'
  | 'spotlight'
  | 'system';
export type CursorSizeId = 'sm' | 'md' | 'lg';
export type CursorColorId = 'theme' | 'ink' | 'sage' | 'cobalt' | 'gold' | 'rose';

export interface Appearance {
  personality: string;
  mode: ThemeMode;
  uiFont: string;
  headingFont: string;
  docFont: string;
  fontSize: number;
  density: Density;
  radiusMode: RadiusMode;
  motionMode: MotionMode;
  accent: AccentId;
  cursorStyle: CursorStyleId;
  cursorSize: CursorSizeId;
  cursorColor: CursorColorId;
  cursorRing: boolean;
  cursorRipple: boolean;
  cursorTilt: boolean;
  navLayout: NavLayout;
  focusMode: boolean;
}

export interface WorkspacePersonality {
  id: string;
  title: string;
  traits: string;
  custom?: boolean;
  preview: {
    bg: string;
    frame: string;
    sidebar: string;
    card: string;
    ink: string;
    muted: string;
    radius: string;
  };
  settings: Omit<Appearance, 'personality' | 'navLayout' | 'focusMode'>;
}

const ACCENT_PREVIEW_COLORS: Record<
  AccentId,
  {
    light: { bg: string; frame: string; sidebar: string; card: string; ink: string; muted: string };
    dark: { bg: string; frame: string; sidebar: string; card: string; ink: string; muted: string };
  }
> = {
  lavender: {
    light: { bg: '#EFE4FA', frame: '#E3D0F7', sidebar: '#CFAEEE', card: '#D8BFEF', ink: '#201930', muted: '#5D4F7A' },
    dark: { bg: '#2A1D3D', frame: '#3A2953', sidebar: '#896DAF', card: '#795F9E', ink: '#F5F0FC', muted: '#C8B9E0' },
  },
  sage: {
    light: { bg: '#E5F0E9', frame: '#D6E7DC', sidebar: '#9FC4AD', card: '#B8D4C2', ink: '#14261B', muted: '#436850' },
    dark: { bg: '#132018', frame: '#1C2E23', sidebar: '#5C886C', card: '#4B7259', ink: '#EBF5EE', muted: '#A7C7B2' },
  },
  peach: {
    light: { bg: '#F9EAE2', frame: '#F4DDD1', sidebar: '#DFA990', card: '#EBC2AE', ink: '#2C150C', muted: '#7A4C3A' },
    dark: { bg: '#241814', frame: '#33221C', sidebar: '#9C6C58', card: '#825746', ink: '#FDF1EC', muted: '#D4B0A2' },
  },
  powder: {
    light: { bg: '#E6EFF9', frame: '#D6E6F6', sidebar: '#9EBFE2', card: '#B6D0EC', ink: '#112131', muted: '#436583' },
    dark: { bg: '#131C26', frame: '#1D2B3B', sidebar: '#58789C', card: '#496686', ink: '#EDF4FB', muted: '#A9C0D8' },
  },
  butter: {
    light: { bg: '#FAF2D9', frame: '#F4E6BB', sidebar: '#D9BE76', card: '#E7D195', ink: '#292004', muted: '#6E5B1E' },
    dark: { bg: '#211C10', frame: '#2E2716', sidebar: '#8D7A44', card: '#756436', ink: '#F9F3DF', muted: '#CFC195' },
  },
  rose: {
    light: { bg: '#F8E5EE', frame: '#F2D5E3', sidebar: '#DB9DB9', card: '#E7B7CD', ink: '#2B111C', muted: '#774259' },
    dark: { bg: '#24141D', frame: '#331D29', sidebar: '#995D7A', card: '#7E4B64', ink: '#FCF0F6', muted: '#D6AFC2' },
  },
  mono: {
    light: { bg: '#EAE9E4', frame: '#DFDDD6', sidebar: '#C7C5BD', card: '#CFCBC2', ink: '#1F1E1B', muted: '#66645D' },
    dark: { bg: '#181816', frame: '#232320', sidebar: '#595852', card: '#474641', ink: '#F2F1EC', muted: '#ABA9A1' },
  },
  navy: {
    light: { bg: '#E4ECF6', frame: '#D2E0F0', sidebar: '#8FAAD0', card: '#A8BEE0', ink: '#0F1C2E', muted: '#3D567B' },
    dark: { bg: '#1A273D', frame: '#233450', sidebar: '#536F97', card: '#466188', ink: '#F1F5FB', muted: '#B6C5DC' },
  },
  paper: {
    light: { bg: '#F1E5CC', frame: '#E5D5B6', sidebar: '#C9B48F', card: '#D5C2A0', ink: '#292014', muted: '#655640' },
    dark: { bg: '#211B12', frame: '#2E261A', sidebar: '#7B6747', card: '#655439', ink: '#F5ECDA', muted: '#C7B698' },
  },
  charcoal: {
    light: { bg: '#E8EBEE', frame: '#D8DDE2', sidebar: '#9FA8B1', card: '#BAC2CA', ink: '#16181A', muted: '#525A62' },
    dark: { bg: '#181A1C', frame: '#23272A', sidebar: '#555C61', card: '#454B50', ink: '#F2F4F7', muted: '#A9B0B8' },
  },
};

export const WORKSPACE_PERSONALITIES: WorkspacePersonality[] = [
  {
    id: 'minimalist',
    title: 'The Minimalist',
    traits: 'Clean · Monochrome · Sharp',
    preview: {
      bg: '#EAE9E4',
      frame: '#DFDDD6',
      sidebar: '#C7C5BD',
      card: '#CFCBC2',
      ink: '#1F1E1B',
      muted: '#66645D',
      radius: '4px',
    },
    settings: {
      mode: 'light',
      accent: 'mono',
      uiFont: 'Inter',
      headingFont: 'Geist',
      docFont: 'Inter',
      fontSize: 16,
      density: 'comfortable',
      radiusMode: 'sharp',
      motionMode: 'expressive',
      cursorStyle: 'crosshair',
      cursorSize: 'sm',
      cursorColor: 'ink',
      cursorRing: false,
      cursorRipple: true,
      cursorTilt: true,
    },
  },
  {
    id: 'creative',
    title: 'The Creative',
    traits: 'Pastel · Playful · Rounded',
    preview: {
      bg: '#EFE4FA',
      frame: '#E3D0F7',
      sidebar: '#CFAEEE',
      card: '#D8BFEF',
      ink: '#201930',
      muted: '#5D4F7A',
      radius: '12px',
    },
    settings: {
      mode: 'light',
      accent: 'lavender',
      uiFont: 'Plus Jakarta Sans',
      headingFont: 'Playfair Display',
      docFont: 'Plus Jakarta Sans',
      fontSize: 16,
      density: 'comfortable',
      radiusMode: 'rounded',
      motionMode: 'expressive',
      cursorStyle: 'pen',
      cursorSize: 'md',
      cursorColor: 'theme',
      cursorRing: true,
      cursorRipple: true,
      cursorTilt: true,
    },
  },
  {
    id: 'professional',
    title: 'The Professional',
    traits: 'Navy · Structured · Compact',
    preview: {
      bg: '#1A273D',
      frame: '#233450',
      sidebar: '#536F97',
      card: '#466188',
      ink: '#F1F5FB',
      muted: '#B6C5DC',
      radius: '7px',
    },
    settings: {
      mode: 'dark',
      accent: 'navy',
      uiFont: 'IBM Plex Sans',
      headingFont: 'IBM Plex Sans',
      docFont: 'IBM Plex Sans',
      fontSize: 16,
      density: 'compact',
      radiusMode: 'structured',
      motionMode: 'expressive',
      cursorStyle: 'ring',
      cursorSize: 'md',
      cursorColor: 'cobalt',
      cursorRing: true,
      cursorRipple: true,
      cursorTilt: false,
    },
  },
  {
    id: 'dreamer',
    title: 'The Dreamer',
    traits: 'Lavender · Glass · Ambient',
    preview: {
      bg: '#2A1D3D',
      frame: '#3A2953',
      sidebar: '#896DAF',
      card: '#795F9E',
      ink: '#F5F0FC',
      muted: '#C8B9E0',
      radius: '11px',
    },
    settings: {
      mode: 'dark',
      accent: 'lavender',
      uiFont: 'Sora',
      headingFont: 'Cormorant Garamond',
      docFont: 'Lora',
      fontSize: 16,
      density: 'comfortable',
      radiusMode: 'rounded',
      motionMode: 'expressive',
      cursorStyle: 'quill',
      cursorSize: 'md',
      cursorColor: 'theme',
      cursorRing: true,
      cursorRipple: true,
      cursorTilt: true,
    },
  },
  {
    id: 'academic',
    title: 'The Academic',
    traits: 'Paper · Serif · Editorial',
    preview: {
      bg: '#F1E5CC',
      frame: '#E5D5B6',
      sidebar: '#C9B48F',
      card: '#D5C2A0',
      ink: '#292014',
      muted: '#655640',
      radius: '7px',
    },
    settings: {
      mode: 'light',
      accent: 'paper',
      uiFont: 'Lora',
      headingFont: 'Playfair Display',
      docFont: 'Source Serif 4',
      fontSize: 16,
      density: 'comfortable',
      radiusMode: 'structured',
      motionMode: 'expressive',
      cursorStyle: 'pen',
      cursorSize: 'md',
      cursorColor: 'gold',
      cursorRing: true,
      cursorRipple: true,
      cursorTilt: true,
    },
  },
  {
    id: 'focused',
    title: 'The Focused',
    traits: 'Dark · Minimal · Distraction-free',
    preview: {
      bg: '#181A1C',
      frame: '#23272A',
      sidebar: '#555C61',
      card: '#454B50',
      ink: '#F2F4F7',
      muted: '#A9B0B8',
      radius: '7px',
    },
    settings: {
      mode: 'dark',
      accent: 'charcoal',
      uiFont: 'Inter',
      headingFont: 'Inter',
      docFont: 'IBM Plex Sans',
      fontSize: 16,
      density: 'compact',
      radiusMode: 'structured',
      motionMode: 'calm',
      cursorStyle: 'nib',
      cursorSize: 'sm',
      cursorColor: 'ink',
      cursorRing: false,
      cursorRipple: false,
      cursorTilt: false,
    },
  },
];

export const CURSOR_STYLES: { id: CursorStyleId; label: string; note: string }[] = [
  { id: 'pen', label: 'Fountain Pen', note: 'Slim editorial fountain pen' },
  { id: 'pencil', label: 'Drafting Pencil', note: 'Graphite studio pencil' },
  { id: 'quill', label: 'Quill Feather', note: 'Curved feather quill' },
  { id: 'crosshair', label: 'Precision Crosshair', note: 'Fine drafting reticle' },
  { id: 'nib', label: 'Calligraphy Ink Nib', note: 'Diamond ink nib & halo' },
  { id: 'ring', label: 'Minimal Ring', note: 'Precision dot with ring' },
  { id: 'spotlight', label: 'Soft Highlighter', note: 'Translucent pastel wash' },
  { id: 'system', label: 'System Default', note: 'Standard OS pointer' },
];

export const CURSOR_SIZES: { id: CursorSizeId; label: string; scale: number }[] = [
  { id: 'sm', label: 'Small', scale: 0.8 },
  { id: 'md', label: 'Medium', scale: 1 },
  { id: 'lg', label: 'Large', scale: 1.12 },
];

export const CURSOR_COLORS: {
  id: CursorColorId;
  label: string;
  swatch: string;
  light: string;
  dark: string;
  tint: string;
}[] = [
  {
    id: 'theme',
    label: 'Theme Accent',
    swatch: 'var(--brand)',
    light: 'var(--accent-strong)',
    dark: 'var(--accent-strong)',
    tint: 'var(--brand)',
  },
  {
    id: 'ink',
    label: 'Classic Ink',
    swatch: '#201930',
    light: '#201930',
    dark: '#f5f0fc',
    tint: '#b8b0cc',
  },
  {
    id: 'sage',
    label: 'Sage Ink',
    swatch: '#467d5f',
    light: '#245038',
    dark: '#a9cfb7',
    tint: '#c9dfd1',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Ink',
    swatch: '#3a6ea5',
    light: '#214c7a',
    dark: '#a9c6e4',
    tint: '#d5e4f4',
  },
  {
    id: 'gold',
    label: 'Warm Gold',
    swatch: '#9a7a18',
    light: '#6e560c',
    dark: '#e9d9a2',
    tint: '#f6e8b5',
  },
  {
    id: 'rose',
    label: 'Rose Ink',
    swatch: '#b8507a',
    light: '#7d284b',
    dark: '#efb6cb',
    tint: '#f0c7d8',
  },
];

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
  { id: 'navy', label: 'Navy Structured', swatch: '#4A658A' },
  { id: 'paper', label: 'Archival Paper', swatch: '#DFCFAF' },
  { id: 'charcoal', label: 'Slate Charcoal', swatch: '#4B5156' },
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
  personality: 'creative',
  mode: 'system',
  uiFont: 'IBM Plex Sans',
  headingFont: 'Playfair Display',
  docFont: 'IBM Plex Sans',
  fontSize: 16,
  density: 'comfortable',
  radiusMode: 'rounded',
  motionMode: 'expressive',
  accent: 'lavender',
  cursorStyle: 'pen',
  cursorSize: 'md',
  cursorColor: 'theme',
  cursorRing: true,
  cursorRipple: true,
  cursorTilt: true,
  navLayout: 'top',
  focusMode: false,
};

const STORAGE_KEY = 'briefready:appearance';
const CUSTOM_PERSONALITIES_KEY = 'briefready:custom-personalities';

const VALID_STYLES = new Set<CursorStyleId>([
  'pen',
  'pencil',
  'quill',
  'crosshair',
  'nib',
  'ring',
  'spotlight',
  'system',
]);
const VALID_SIZES = new Set<CursorSizeId>(['sm', 'md', 'lg']);
const VALID_COLORS = new Set<CursorColorId>(['theme', 'ink', 'sage', 'cobalt', 'gold', 'rose']);
const VALID_ACCENTS = new Set<AccentId>([
  'lavender',
  'sage',
  'peach',
  'powder',
  'butter',
  'rose',
  'mono',
  'navy',
  'paper',
  'charcoal',
]);
const VALID_PERSONALITIES = new Set<PersonalityId>([
  'minimalist',
  'creative',
  'professional',
  'dreamer',
  'academic',
  'focused',
]);

function readCustomPersonalities(): WorkspacePersonality[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PERSONALITIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WorkspacePersonality =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && item.settings && item.preview),
    );
  } catch {
    return [];
  }
}

function readAppearance(customList: WorkspacePersonality[]): Appearance {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<Appearance>;
    const customIds = new Set(customList.map((c) => c.id));
    const personality =
      parsed.personality === 'custom' ||
      (parsed.personality && (VALID_PERSONALITIES.has(parsed.personality as PersonalityId) || customIds.has(parsed.personality)))
        ? parsed.personality
        : 'custom';
    return {
      ...DEFAULT_APPEARANCE,
      ...parsed,
      personality,
      accent: parsed.accent && VALID_ACCENTS.has(parsed.accent) ? parsed.accent : 'lavender',
      radiusMode:
        parsed.radiusMode === 'sharp' || parsed.radiusMode === 'structured' || parsed.radiusMode === 'rounded'
          ? parsed.radiusMode
          : 'rounded',
      motionMode:
        parsed.motionMode === 'calm' || parsed.motionMode === 'expressive' ? parsed.motionMode : 'expressive',
      fontSize: typeof parsed.fontSize === 'number' ? Math.min(19, Math.max(14, parsed.fontSize)) : 16,
      cursorStyle: parsed.cursorStyle && VALID_STYLES.has(parsed.cursorStyle) ? parsed.cursorStyle : 'pen',
      cursorSize: parsed.cursorSize && VALID_SIZES.has(parsed.cursorSize) ? parsed.cursorSize : 'md',
      cursorColor: parsed.cursorColor && VALID_COLORS.has(parsed.cursorColor) ? parsed.cursorColor : 'theme',
      cursorRing: typeof parsed.cursorRing === 'boolean' ? parsed.cursorRing : true,
      cursorRipple: typeof parsed.cursorRipple === 'boolean' ? parsed.cursorRipple : true,
      cursorTilt: typeof parsed.cursorTilt === 'boolean' ? parsed.cursorTilt : true,
      navLayout: parsed.navLayout === 'side' || parsed.navLayout === 'top' ? parsed.navLayout : 'top',
      focusMode: Boolean(parsed.focusMode),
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
  root.dataset.radius = appearance.radiusMode;
  root.dataset.motion = appearance.motionMode;
  root.dataset.cursorStyle = appearance.cursorStyle;
  root.dataset.cursorSize = appearance.cursorSize;
  root.dataset.cursorTilt = appearance.cursorTilt ? 'true' : 'false';
  root.dataset.focusMode = appearance.focusMode ? 'true' : 'false';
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

  const sizeEntry = CURSOR_SIZES.find((s) => s.id === appearance.cursorSize) ?? CURSOR_SIZES[1];
  const colorEntry = CURSOR_COLORS.find((c) => c.id === appearance.cursorColor) ?? CURSOR_COLORS[0];
  root.style.setProperty('--cursor-scale', String(sizeEntry.scale));
  root.style.setProperty('--cursor-accent', dark ? colorEntry.dark : colorEntry.light);
  root.style.setProperty('--cursor-tint', colorEntry.tint);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#141020' : '#ECE3FA');
}

interface AppearanceContextValue {
  appearance: Appearance;
  customPersonalities: WorkspacePersonality[];
  isDark: boolean;
  setAppearance: (patch: Partial<Appearance>) => void;
  applyPersonality: (id: string) => void;
  saveCustomPersonality: (title: string) => WorkspacePersonality | null;
  deleteCustomPersonality: (id: string) => void;
  resetAppearance: () => void;
  cycleMode: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

let transitionTimer = 0;

function triggerSmoothThemeTransition() {
  if (typeof document === 'undefined') return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reduced) return;
  const root = document.documentElement;
  root.classList.add('personality-transition');
  if (transitionTimer) window.clearTimeout(transitionTimer);
  transitionTimer = window.setTimeout(() => {
    root.classList.remove('personality-transition');
    transitionTimer = 0;
  }, 420);
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [customPersonalities, setCustomPersonalities] = useState<WorkspacePersonality[]>(() => readCustomPersonalities());
  const [appearance, setState] = useState<Appearance>(() => readAppearance(readCustomPersonalities()));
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
    try {
      localStorage.setItem(CUSTOM_PERSONALITIES_KEY, JSON.stringify(customPersonalities));
    } catch {
      /* storage may be unavailable */
    }
  }, [customPersonalities]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const setAppearance = useCallback((patch: Partial<Appearance>) => {
    if (
      'mode' in patch ||
      'accent' in patch ||
      'radiusMode' in patch ||
      'density' in patch ||
      'navLayout' in patch ||
      'focusMode' in patch
    ) {
      triggerSmoothThemeTransition();
    }
    setState((prev) => {
      const keys = Object.keys(patch);
      const keepPersonality = keys.every((k) => k === 'navLayout' || k === 'focusMode');
      return {
        ...prev,
        ...patch,
        personality: patch.personality ?? (keepPersonality ? prev.personality : 'custom'),
      };
    });
  }, []);

  const applyPersonality = useCallback(
    (id: string) => {
      const preset =
        WORKSPACE_PERSONALITIES.find((p) => p.id === id) ?? customPersonalities.find((p) => p.id === id);
      if (!preset) return;
      triggerSmoothThemeTransition();
      setState((prev) => ({
        personality: preset.id,
        navLayout: prev.navLayout,
        focusMode: prev.focusMode,
        ...preset.settings,
      }));
    },
    [customPersonalities],
  );

  const saveCustomPersonality = useCallback(
    (rawTitle: string): WorkspacePersonality | null => {
      const title = rawTitle.trim();
      if (!title) return null;
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
      const dark = appearance.mode === 'dark' || (appearance.mode === 'system' && prefersDark);
      const palette = ACCENT_PREVIEW_COLORS[appearance.accent] ?? ACCENT_PREVIEW_COLORS.lavender;
      const colors = dark ? palette.dark : palette.light;
      const radius =
        appearance.radiusMode === 'sharp' ? '4px' : appearance.radiusMode === 'rounded' ? '12px' : '7px';

      const { personality: _unused, navLayout: _unusedLayout, focusMode: _unusedFocus, ...rest } = appearance;
      const created: WorkspacePersonality = {
        id: `custom-${Date.now()}`,
        title,
        traits: [
          dark ? 'Dark' : 'Light',
          appearance.uiFont.split(' ')[0],
          appearance.radiusMode === 'sharp'
            ? 'Sharp'
            : appearance.radiusMode === 'rounded'
              ? 'Rounded'
              : 'Balanced',
        ].join(' · '),
        custom: true,
        preview: { ...colors, radius },
        settings: { ...rest },
      };

      setCustomPersonalities((prev) => [...prev, created]);
      setState((prev) => ({ ...prev, personality: created.id }));
      return created;
    },
    [appearance],
  );

  const deleteCustomPersonality = useCallback((id: string) => {
    setCustomPersonalities((prev) => prev.filter((item) => item.id !== id));
    setState((prev) => (prev.personality === id ? { ...prev, personality: 'custom' } : prev));
  }, []);

  const resetAppearance = useCallback(() => {
    triggerSmoothThemeTransition();
    setState(DEFAULT_APPEARANCE);
  }, []);

  const cycleMode = useCallback(() => {
    triggerSmoothThemeTransition();
    setState((prev) => ({
      ...prev,
      mode: prev.mode === 'light' ? 'dark' : prev.mode === 'dark' ? 'system' : 'light',
      personality: 'custom',
    }));
  }, []);

  const isDark = appearance.mode === 'dark' || (appearance.mode === 'system' && systemDark);

  const value = useMemo(
    () => ({
      appearance,
      customPersonalities,
      isDark,
      setAppearance,
      applyPersonality,
      saveCustomPersonality,
      deleteCustomPersonality,
      resetAppearance,
      cycleMode,
    }),
    [
      appearance,
      customPersonalities,
      isDark,
      setAppearance,
      applyPersonality,
      saveCustomPersonality,
      deleteCustomPersonality,
      resetAppearance,
      cycleMode,
    ],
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
