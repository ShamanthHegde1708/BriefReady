import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  FileCheck2,
  FilePlus2,
  FileSignature,
  Files,
  Gavel,
  GitCompare,
  HelpCircle,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  PanelLeft,
  PanelTop,
  PenTool,
  Search,
  Settings,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppearance } from '../lib/appearance';
import { useAuth } from '../lib/auth';
import { usePresence } from '../lib/motion';
import { AppearanceDrawer } from './AppearanceStudio';
import { Wordmark } from './Brand';
import { openCommandPalette } from './CommandPalette';
import { MorphIcon } from './MotionPrimitives';
import { FocusModeToggle } from './FocusModeToggle';
import { openHelpGuide } from './HelpGuideModal';
import { ThemeToggle } from './ThemeToggle';
import { radialNavigate } from '../lib/motion';
import { ProfileAvatar } from './ui';

interface NavEntry {
  to: string;
  label: string;
  note?: string;
  icon: typeof LayoutDashboard;
}

const PRIMARY_NAV: NavEntry[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/briefs', label: 'Projects', icon: Files },
  { to: '/timeline', label: 'Timeline', icon: Calendar },
  { to: '/approvals', label: 'Sign-Offs', icon: FileSignature },
  { to: '/courtroom', label: 'Dispute Simulator', icon: Gavel },
];

const MORE_NAV: NavEntry[] = [
  { to: '/scope-changes', label: 'Scope Changes', note: 'Change request impact', icon: GitCompare },
  { to: '/proposals', label: 'Proposals', note: 'Client-ready documents', icon: FileCheck2 },
  { to: '/version-history', label: 'Version History', note: 'Saved brief snapshots', icon: History },
  { to: '/client-connect', label: 'Client Connect', note: 'Emails & auto-reminders', icon: Mail },
  { to: '/whats-new', label: "What's New", note: 'Versions & additions', icon: Sparkles },
];

const ACCOUNT_NAV: NavEntry[] = [
  { to: '/profile', label: 'Profile & Business Card', icon: UserRound },
  { to: '/settings', label: 'Settings & Themes', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { appearance, setAppearance } = useAppearance();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isSidebarLayout = appearance.navLayout === 'side';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const morePresence = usePresence(moreOpen, 140);
  const accountPresence = usePresence(accountOpen, 140);
  const mobilePresence = usePresence(mobileOpen, 145);

  const moreRef = useRef<HTMLDivElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!moreOpen && !accountOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (accountRef.current && !accountRef.current.contains(target)) setAccountOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen, accountOpen]);

  const handleLogout = async () => {
    setAccountOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const toggleNavLayout = () => {
    setMoreOpen(false);
    setAccountOpen(false);
    setAppearance({ navLayout: isSidebarLayout ? 'top' : 'side' });
  };

  const activeMoreItem = MORE_NAV.find((item) => pathname === item.to);
  const activeAccountItem = ACCOUNT_NAV.find((item) => pathname === item.to);

  const renderSidebarNav = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={`flex h-[4.25rem] items-center border-b border-line ${compact ? 'justify-center px-2' : 'px-5'}`}>
        <Wordmark to="/" compact={compact} className={compact ? 'h-8' : 'h-7'} />
      </div>

      <div className="dropdown-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          {!compact && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
              Workspace
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Sidebar workspace navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'nav-pill-active text-accent-strong'
                        : 'border-transparent text-muted hover:border-[color:var(--alpha-border)] hover:bg-surface2/60 hover:text-ink'
                    } ${compact ? 'justify-center px-2' : ''}`
                  }
                >
                  <Icon className="h-[1.02rem] w-[1.02rem] shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div>
          {!compact && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
              Delivery &amp; Tools
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Sidebar tools navigation">
            {MORE_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'nav-pill-active text-accent-strong'
                        : 'border-transparent text-muted hover:border-[color:var(--alpha-border)] hover:bg-surface2/60 hover:text-ink'
                    } ${compact ? 'justify-center px-2' : ''}`
                  }
                >
                  <Icon className="h-[1.02rem] w-[1.02rem] shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div>
          {!compact && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
              Account
            </p>
          )}
          <nav className="space-y-0.5" aria-label="Sidebar account navigation">
            {ACCOUNT_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors duration-150 ${
                      isActive
                        ? 'nav-pill-active text-accent-strong'
                        : 'border-transparent text-muted hover:border-[color:var(--alpha-border)] hover:bg-surface2/60 hover:text-ink'
                    } ${compact ? 'justify-center px-2' : ''}`
                  }
                >
                  <Icon className="h-[1.02rem] w-[1.02rem] shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="space-y-1.5 border-t border-line p-2.5">
        <FocusModeToggle showLabel className="w-full justify-start !rounded-[var(--r-control)] !border-transparent !bg-transparent hover:!bg-surface2/80" />
        <button
          type="button"
          onClick={() => openHelpGuide()}
          title="Help, sign-in & 16-digit App Password guide"
          className={`flex w-full items-center gap-2 rounded-lg py-2 text-[11px] font-medium text-muted transition-colors hover:bg-surface2/80 hover:text-ink ${
            compact ? 'justify-center px-0' : 'px-2.5'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5 shrink-0" />
          {!compact && 'Help & guide'}
        </button>
        <button
          type="button"
          onClick={toggleNavLayout}
          title="Move navigation to top bar"
          className={`flex w-full items-center gap-2 rounded-lg py-2 text-[11px] font-medium text-muted transition-colors hover:bg-surface2/80 hover:text-ink ${
            compact ? 'justify-center px-0' : 'px-2.5'
          }`}
        >
          <PanelTop className="h-3.5 w-3.5 shrink-0" />
          {!compact && 'Move bar to top'}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`hidden w-full items-center gap-2 rounded-lg py-2 text-[11px] font-medium text-faint transition-colors hover:text-ink lg:flex ${
            compact ? 'justify-center px-0' : 'px-2.5'
          }`}
        >
          <ChevronLeft className={`h-3.5 w-3.5 transition-transform ${compact ? 'rotate-180' : ''}`} />
          {!compact && 'Collapse sidebar'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="app-ambient-bg pointer-events-none fixed inset-0 -z-10" />

      {isSidebarLayout && (
        <aside
          aria-label="Sidebar navigation"
          className={`fixed inset-y-0 left-0 z-30 hidden overflow-hidden border-r border-line bg-surface/65 backdrop-blur-2xl shadow-[0_12px_36px_-20px_var(--accent-line)] transition-[width,background-color,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
            collapsed ? 'w-[4.5rem]' : 'w-[15rem]'
          }`}
        >
          {renderSidebarNav(collapsed)}
        </aside>
      )}

      <div
        className={`min-w-0 transition-[padding] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isSidebarLayout ? (collapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-[15rem]') : ''
        }`}
      >
        <header className="sticky top-0 z-30 border-b border-[color:var(--alpha-border)] bg-canvas/70 backdrop-blur-2xl transition-colors duration-300">
          <div className="flex h-[4.25rem] w-full items-center gap-2 px-3 sm:gap-3 sm:px-5">
            {/* Far left: mobile trigger + Logo pinned to left edge */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="icon-btn !h-8 !w-8 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className={isSidebarLayout ? 'lg:hidden' : undefined}>
                <Wordmark to="/" className="h-6 shrink-0 sm:h-7" />
              </div>
            </div>

            {/* Spaced primary navigation sections (when navLayout === 'top') */}
            {!isSidebarLayout && (
              <nav
                aria-label="Primary navigation"
                className="hidden min-w-0 flex-1 items-center gap-0.5 lg:ml-2 lg:flex xl:ml-4 xl:gap-1"
              >
                {PRIMARY_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1.5 text-[0.74rem] font-medium transition-colors duration-150 xl:px-2.5 xl:text-[0.78rem] ${
                          isActive
                            ? 'nav-pill-active text-accent-strong'
                            : 'border-transparent text-muted hover:border-[color:var(--alpha-border)] hover:bg-surface2/60 hover:text-ink'
                        }`
                      }
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}

                <div ref={moreRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      setMoreOpen((prev) => !prev);
                    }}
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    aria-label="More tools"
                    title={activeMoreItem ? `More · ${activeMoreItem.label}` : 'Delivery & additional tools'}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[0.74rem] font-medium transition-colors duration-150 xl:gap-1.5 xl:px-2.5 xl:text-[0.78rem] ${
                      activeMoreItem || moreOpen
                        ? 'nav-pill-active text-accent-strong'
                        : 'border-transparent text-muted hover:border-[color:var(--alpha-border)] hover:bg-surface2/60 hover:text-ink'
                    }`}
                  >
                    {activeMoreItem && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-strong)]" aria-hidden="true" />
                    )}
                    <span>More</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {morePresence.mounted && (
                    <div
                      role={morePresence.state === 'exit' ? undefined : 'menu'}
                      aria-hidden={morePresence.state === 'exit' ? true : undefined}
                      aria-label={morePresence.state === 'exit' ? undefined : 'More workspace tools'}
                      data-state={morePresence.state}
                      className="dropdown-menu origin-top-left absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-[color:var(--alpha-border-strong)] bg-surface/95 p-1.5 backdrop-blur-md shadow-[0_22px_50px_-14px_rgba(20,16,36,0.28),0_0_0_1px_var(--accent-tint)]"
                    >
                      <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                        Delivery &amp; Tools
                      </p>
                      <div className="space-y-0.5">
                        {MORE_NAV.map((item, idx) => {
                          const Icon = item.icon;
                          const active = pathname === item.to;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              role={morePresence.state === 'exit' ? undefined : 'menuitem'}
                              onClick={() => setMoreOpen(false)}
                              style={{ '--stagger-index': idx } as CSSProperties}
                              className={`stagger-item flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors ${
                                active
                                  ? 'bg-accent-tint/85 text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]'
                                  : 'text-muted hover:bg-surface2/80 hover:text-ink'
                              }`}
                            >
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface2/90 text-accent-strong">
                                <Icon className="h-3.5 w-3.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-medium text-ink">{item.label}</span>
                                {item.note && (
                                  <span className="block truncate text-[10.5px] text-faint">{item.note}</span>
                                )}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </nav>
            )}

            {/* Far right: Command Palette (Ctrl+K) + icon-only New brief + single Personalities & Cursor button + Move sidebar option + Help + Focus Eye + ThemeToggle + Profile/Account */}
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={openCommandPalette}
                aria-label="Open command palette"
                title="Quick command palette (Ctrl+K)"
                className="icon-btn hidden !h-8 !w-8 sm:inline-flex"
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              <Link
                to="/workspace"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  radialNavigate(navigate, '/workspace', e);
                }}
                aria-label="New brief"
                title="Create New Brief"
                className={`btn btn-primary !h-8 !w-8 rounded-full !p-0 ${
                  pathname === '/workspace' ? 'ring-2 ring-[color:var(--accent-tint)]' : ''
                }`}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => setStudioOpen(true)}
                className="icon-btn !h-8 !w-8"
                aria-label="Open personalities and cursor"
                title="Customize personalities & cursor"
              >
                <PenTool className="h-3.5 w-3.5 text-accent-strong" />
              </button>

              <button
                type="button"
                onClick={toggleNavLayout}
                className="icon-btn hidden !h-8 !w-8 lg:inline-flex"
                aria-label={isSidebarLayout ? 'Switch navigation to top bar' : 'Switch navigation to side bar'}
                title={isSidebarLayout ? 'Move navigation to top bar' : 'Move navigation to left sidebar'}
              >
                {isSidebarLayout ? (
                  <MorphIcon
                    active={false}
                    inactive={<PanelTop className="h-3.5 w-3.5" />}
                    activeIcon={<PanelLeft className="h-3.5 w-3.5" />}
                    className="h-3.5 w-3.5"
                  />
                ) : (
                  <MorphIcon
                    active
                    inactive={<PanelTop className="h-3.5 w-3.5" />}
                    activeIcon={<PanelLeft className="h-3.5 w-3.5" />}
                    className="h-3.5 w-3.5"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => openHelpGuide()}
                className="icon-btn !h-8 !w-8"
                aria-label="Help & setup guide"
                title="Help, sign-in & 16-digit App Password guide"
                data-testid="help-guide-button"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>

              <FocusModeToggle compact />
              <div className="hidden sm:block">
                <ThemeToggle compact />
              </div>

              {user ? (
                <div ref={accountRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setAccountOpen((prev) => !prev);
                    }}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    aria-label="Account menu"
                    title="Profile, settings & account"
                    className={`flex items-center gap-1.5 rounded-full border p-0.5 pr-2 transition-colors duration-150 ${
                      activeAccountItem || accountOpen
                        ? 'border-[color:var(--accent-line)] bg-accent-tint/60'
                        : 'border-line bg-surface hover:border-[color:var(--accent-line)]'
                    }`}
                  >
                    <ProfileAvatar name={user.name} photo={user.avatarPhoto} size="sm" />
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-muted transition-transform duration-200 ${accountOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {accountPresence.mounted && (
                    <div
                      role={accountPresence.state === 'exit' ? undefined : 'menu'}
                      aria-hidden={accountPresence.state === 'exit' ? true : undefined}
                      aria-label={accountPresence.state === 'exit' ? undefined : 'Account menu'}
                      data-state={accountPresence.state}
                      className="dropdown-menu origin-top-right absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-[color:var(--alpha-border-strong)] bg-surface/95 p-1.5 backdrop-blur-md shadow-[0_22px_50px_-14px_rgba(20,16,36,0.28),0_0_0_1px_var(--accent-tint)]"
                    >
                      <div className="mb-1.5 rounded-xl bg-surface2/75 px-3 py-2">
                        <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                        <p className="truncate text-[11px] text-faint">{user.email}</p>
                      </div>
                      <div className="space-y-0.5">
                        {ACCOUNT_NAV.map((item, idx) => {
                          const Icon = item.icon;
                          const active = pathname === item.to;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              role={accountPresence.state === 'exit' ? undefined : 'menuitem'}
                              onClick={() => setAccountOpen(false)}
                              style={{ '--stagger-index': idx } as CSSProperties}
                              className={`stagger-item flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                                active ? 'bg-accent-tint text-accent-strong' : 'text-muted hover:bg-surface2/80 hover:text-ink'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={toggleNavLayout}
                          className="hidden w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-muted transition-colors hover:bg-surface2/80 hover:text-ink lg:flex"
                        >
                          {isSidebarLayout ? (
                            <PanelTop className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <PanelLeft className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{isSidebarLayout ? 'Use top navigation' : 'Use left sidebar'}</span>
                        </button>
                        <div className="my-1 border-t border-line" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-muted transition-colors hover:bg-[color:var(--alert-bg)] hover:text-[color:var(--alert-ink)]"
                        >
                          <LogOut className="h-3.5 w-3.5 shrink-0" />
                          <span>Log out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/login"
                  aria-label="Sign in"
                  className="btn btn-secondary !h-8 !px-2.5 !text-xs sm:!px-3"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Sign in</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[78rem] px-4 py-7 sm:px-7 sm:py-10">{children}</main>
      </div>

      {/* Mobile & tablet navigation drawer */}
      {mobilePresence.mounted && (
        <div
          aria-hidden={mobilePresence.state === 'exit' ? true : undefined}
          className={`fixed inset-0 z-50 flex lg:hidden ${
            mobilePresence.state === 'exit' ? 'pointer-events-none' : ''
          }`}
        >
          <button
            type="button"
            aria-label="Close navigation"
            className={`absolute inset-0 bg-[rgba(20,16,32,0.38)] backdrop-blur-sm ${
              mobilePresence.state === 'exit' ? 'backdrop-exit' : 'backdrop-enter'
            }`}
            onClick={() => setMobileOpen(false)}
          />
          <div
            className={`relative flex h-full w-[17.5rem] flex-col border-r border-[color:var(--alpha-border)] bg-surface/90 backdrop-blur-2xl ${
              mobilePresence.state === 'exit' ? 'drawer-left-exit' : 'drawer-left-enter'
            }`}
          >
            <div className="flex h-[4.25rem] items-center justify-between border-b border-line px-4">
              <Wordmark to="/" className="h-7" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="icon-btn"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="dropdown-scroll flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
              <div>
                <Link
                  to="/workspace"
                  onClick={() => setMobileOpen(false)}
                  className="btn btn-primary btn-sm w-full justify-center"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Create New Brief
                </Link>
              </div>

              <div>
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                  Workspace
                </p>
                <nav className="space-y-0.5" aria-label="Mobile workspace navigation">
                  {PRIMARY_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors ${
                            isActive
                              ? 'border-[color:var(--accent-line)] bg-accent-tint text-accent-strong'
                              : 'border-transparent text-muted hover:bg-surface2/80 hover:text-ink'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <div>
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                  Delivery &amp; Tools
                </p>
                <nav className="space-y-0.5" aria-label="Mobile tools navigation">
                  {MORE_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors ${
                            isActive
                              ? 'border-[color:var(--accent-line)] bg-accent-tint text-accent-strong'
                              : 'border-transparent text-muted hover:bg-surface2/80 hover:text-ink'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </div>

              <div>
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                  Account &amp; Studio
                </p>
                <div className="space-y-0.5">
                  {ACCOUNT_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl border px-3 py-2 text-[0.8125rem] font-medium transition-colors ${
                            isActive
                              ? 'border-[color:var(--accent-line)] bg-accent-tint text-accent-strong'
                              : 'border-transparent text-muted hover:bg-surface2/80 hover:text-ink'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openHelpGuide();
                    }}
                    className="icon-btn h-8 w-8"
                    aria-label="Help & setup guide"
                    title="Help & guide"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                  <FocusModeToggle compact />
                  <ThemeToggle compact />
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="icon-btn h-8 w-8"
                    aria-label="Log out"
                    title="Log out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn btn-secondary btn-sm"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <AppearanceDrawer open={studioOpen} onClose={() => setStudioOpen(false)} />
    </div>
  );
}
