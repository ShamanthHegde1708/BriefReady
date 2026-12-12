import {
  Calendar,
  Command,
  FileCheck2,
  FilePlus2,
  FileSignature,
  Files,
  FileText,
  Gavel,
  GitCompare,
  HelpCircle,
  History,
  LayoutDashboard,
  Mail,
  Moon,
  PanelLeft,
  PanelTop,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { openHelpGuide } from './HelpGuideModal';
import { api } from '../lib/api';
import { useAppearance } from '../lib/appearance';
import { useAuth } from '../lib/auth';
import { navigateWithViewTransition, usePresence } from '../lib/motion';
import type { BriefRecord } from '../lib/records';

interface PaletteAction {
  id: string;
  label: string;
  group: 'Workspace' | 'Navigation' | 'Projects' | 'Preferences';
  hint?: string;
  keywords: string;
  icon: typeof LayoutDashboard;
  run: () => void;
}

export function openCommandPalette(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('briefready:open-command-palette'));
  }
}

export function CommandPalette() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { appearance, isDark, setAppearance } = useAppearance();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { mounted, state } = usePresence(open, 140);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (event.key === 'Escape' && open) {
        event.preventDefault();
        setOpen(false);
      }
    };
    const onOpenEvent = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('briefready:open-command-palette', onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('briefready:open-command-palette', onOpenEvent);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    if (user) {
      api<{ briefs: BriefRecord[] }>('/briefs')
        .then((data) => setBriefs(data.briefs.slice(0, 8)))
        .catch(() => setBriefs([]));
    } else {
      setBriefs([]);
    }
    return () => window.clearTimeout(id);
  }, [open, user]);

  const actions = useMemo<PaletteAction[]>(() => {
    const go = (to: string, morphBriefId?: string) => {
      setOpen(false);
      navigateWithViewTransition(navigate, to, morphBriefId);
    };

    const base: PaletteAction[] = [
      {
        id: 'new-brief',
        label: 'Create New Brief',
        group: 'Workspace',
        hint: 'Workspace Step 01',
        keywords: 'create new brief analyze request workspace',
        icon: FilePlus2,
        run: () => go('/workspace'),
      },
      {
        id: 'demo-workspace',
        label: 'Open Interactive Demo Brief',
        group: 'Workspace',
        hint: 'Demo mode',
        keywords: 'demo sample request clarity',
        icon: FileText,
        run: () => go('/workspace?demo=1'),
      },
      {
        id: 'dashboard',
        label: 'Dashboard Overview',
        group: 'Navigation',
        keywords: 'home stats metrics dashboard',
        icon: LayoutDashboard,
        run: () => go(user ? '/dashboard' : '/'),
      },
      {
        id: 'projects',
        label: 'All Projects',
        group: 'Navigation',
        keywords: 'briefs projects list',
        icon: Files,
        run: () => go('/briefs'),
      },
      {
        id: 'timeline',
        label: 'Project Timeline & Calendar',
        group: 'Navigation',
        keywords: 'timeline milestones tasks google calendar',
        icon: Calendar,
        run: () => go('/timeline'),
      },
      {
        id: 'approvals',
        label: 'Client Sign-Offs',
        group: 'Navigation',
        keywords: 'sign off digital acknowledgement approval',
        icon: FileSignature,
        run: () => go('/approvals'),
      },
      {
        id: 'courtroom',
        label: 'Dispute Simulator',
        group: 'Navigation',
        keywords: 'courtroom judge lawyer dispute evidence',
        icon: Gavel,
        run: () => go('/courtroom'),
      },
      {
        id: 'scope-changes',
        label: 'Scope Changes',
        group: 'Navigation',
        keywords: 'change analyzer impact scope delta',
        icon: GitCompare,
        run: () => go('/scope-changes'),
      },
      {
        id: 'proposals',
        label: 'Proposals & Brief Preview',
        group: 'Navigation',
        keywords: 'proposals client ready export preview',
        icon: FileCheck2,
        run: () => go('/proposals'),
      },
      {
        id: 'history',
        label: 'Version History',
        group: 'Navigation',
        keywords: 'versions snapshots history compare',
        icon: History,
        run: () => go('/version-history'),
      },
      {
        id: 'client-connect',
        label: 'Client Connect & Emails',
        group: 'Navigation',
        keywords: 'email drafts reminders client connect',
        icon: Mail,
        run: () => go('/client-connect'),
      },
      {
        id: 'profile',
        label: 'Profile & Business Card',
        group: 'Navigation',
        keywords: 'business card qr profile avatar pdf vcf',
        icon: UserRound,
        run: () => go('/profile'),
      },
      {
        id: 'whats-new',
        label: "What's New & Version Changes",
        group: 'Navigation',
        keywords: 'changelog release version additions updates',
        icon: Sparkles,
        run: () => go('/whats-new'),
      },
      {
        id: 'help-guide',
        label: 'Help Guide: App, Login & Google App Password',
        group: 'Preferences',
        keywords: 'help walkthrough guide sign in 16 digit app password gmail',
        icon: HelpCircle,
        run: () => {
          setOpen(false);
          openHelpGuide('overview');
        },
      },
      {
        id: 'settings',
        label: 'Settings & Personalities',
        group: 'Preferences',
        keywords: 'settings themes accents cursor security',
        icon: Settings,
        run: () => go('/settings'),
      },
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        group: 'Preferences',
        hint: isDark ? 'Currently dark' : 'Currently light',
        keywords: 'dark light theme appearance mode',
        icon: isDark ? Sun : Moon,
        run: () => {
          setAppearance({ mode: isDark ? 'light' : 'dark' });
          setOpen(false);
        },
      },
      {
        id: 'toggle-nav',
        label: appearance.navLayout === 'side' ? 'Move Navigation Bar to Top' : 'Move Navigation to Left Sidebar',
        group: 'Preferences',
        keywords: 'sidebar top bar toolbar layout position',
        icon: appearance.navLayout === 'side' ? PanelTop : PanelLeft,
        run: () => {
          setAppearance({ navLayout: appearance.navLayout === 'side' ? 'top' : 'side' });
          setOpen(false);
        },
      },
    ];

    const projectItems: PaletteAction[] = briefs.map((brief) => ({
      id: `brief-${brief.id}`,
      label: brief.title || 'Untitled project',
      group: 'Projects',
      hint: `${brief.analysis?.confirmed.length ?? 0} confirmed`,
      keywords: `project brief ${brief.title}`,
      icon: FileText,
      run: () => go(`/workspace?brief=${brief.id}`, brief.id),
    }));

    return [...base, ...projectItems];
  }, [navigate, user, isDark, appearance.navLayout, setAppearance, briefs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!mounted) return null;

  const isExit = state === 'exit';
  const clampedIndex = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;

  const handleListKeyDown = (event: React.KeyboardEvent) => {
    if (!filtered.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      filtered[clampedIndex]?.run();
    }
  };

  const palette = (
    <div
      aria-hidden={isExit ? true : undefined}
      className={`fixed inset-0 z-[85] flex items-start justify-center p-4 pt-[12vh] sm:p-6 sm:pt-[14vh] ${
        isExit ? 'pointer-events-none' : ''
      }`}
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => setOpen(false)}
        className={`absolute inset-0 cursor-default bg-[rgba(18,16,28,0.48)] backdrop-blur-sm ${
          isExit ? 'backdrop-exit' : 'backdrop-enter'
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className={`relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[color:var(--alpha-border-strong)] bg-surface/95 backdrop-blur-2xl shadow-[0_28px_70px_-18px_rgba(16,12,30,0.42)] ${
          isExit ? 'motion-exit' : 'motion-enter'
        }`}
      >
        <div className="focus-spotlight flex items-center gap-2.5 border-b border-[color:var(--alpha-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-accent-strong" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleListKeyDown}
            placeholder="Jump to a route, toggle theme, or search projects…"
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-faint"
          />
          <kbd className="hidden rounded border border-line bg-surface2 px-1.5 py-0.5 font-mono text-[10px] text-faint sm:inline-block">
            ESC
          </kbd>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close palette"
            className="icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="dropdown-scroll max-h-[55vh] overflow-y-auto p-2" role="listbox" aria-label="Available commands">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">No matching commands or projects.</p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const selected = idx === clampedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => item.run()}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-accent-tint text-accent-strong shadow-[inset_0_0_0_1px_var(--accent-line)]'
                          : 'text-ink hover:bg-surface2/80'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-accent-strong">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                      <span className="shrink-0 text-[10px] text-faint">{item.hint ?? item.group}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface2/60 px-4 py-2 text-[10px] text-faint">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" /> Ctrl+K / Cmd+K anywhere
          </span>
          <span>↑↓ Navigate · ↵ Run</span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(palette, document.body) : palette;
}
