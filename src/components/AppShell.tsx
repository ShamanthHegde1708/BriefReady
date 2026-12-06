import {
  ChevronLeft,
  FileCheck2,
  FilePlus2,
  Files,
  GitCompare,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Palette,
  Settings,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { initials } from '../lib/format';
import { AppearanceDrawer } from './AppearanceStudio';
import { Wordmark } from './Brand';
import { ThemeToggle } from './ThemeToggle';

const NAV = [
  { to: '/workspace', label: 'Create New Brief', icon: FilePlus2, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/briefs', label: 'My Projects', icon: Files },
  { to: '/scope-changes', label: 'Scope Changes', icon: GitCompare },
  { to: '/version-history', label: 'Version History', icon: History },
  { to: '/proposals', label: 'Proposals', icon: FileCheck2 },
  { to: '/settings', label: 'Settings & Themes', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebar = (compact: boolean) => (
    <div className="flex h-full flex-col">
      <div className={`flex h-[4.5rem] items-center ${compact ? 'justify-center px-2' : 'px-5'}`}>
        <Wordmark to="/" compact={compact} className={compact ? 'h-8' : 'h-7'} />
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[0.8125rem] font-medium transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isActive
                    ? 'border-[color:var(--accent-line)] bg-accent-tint text-accent-strong shadow-[0_4px_14px_-8px_var(--accent-line)]'
                    : 'border-transparent text-muted hover:translate-x-0.5 hover:bg-surface2/80 hover:text-ink'
                } ${compact ? 'justify-center px-2 hover:translate-x-0' : ''}`
              }
              title={compact ? item.label : undefined}
            >
              <Icon className="h-[1.05rem] w-[1.05rem] shrink-0" />
              {!compact && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-line p-3">
        {!compact && user && (
          <div className="mb-1 flex items-center gap-2.5 rounded-xl bg-surface2 px-2.5 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-tint text-[11px] font-semibold text-accent-strong">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink">{user.name}</p>
              <p className="truncate text-[11px] text-faint">{user.email}</p>
            </div>
          </div>
        )}
        <div className={`flex items-center ${compact ? 'flex-col gap-2' : 'justify-between'}`}>
          {compact ? (
            <ThemeToggle iconOnly />
          ) : (
            <div className="flex items-center gap-1">
              <ThemeToggle compact />
              <button type="button" onClick={() => setStudioOpen(true)} className="icon-btn h-8 w-8" aria-label="Open appearance studio">
                <Palette className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {compact && (
            <button type="button" onClick={() => setStudioOpen(true)} className="icon-btn h-8 w-8" aria-label="Open appearance studio">
              <Palette className="h-3.5 w-3.5" />
            </button>
          )}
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
            <Link to="/login" className="icon-btn h-8 w-8" aria-label="Sign in" title="Sign in">
              <LogIn className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`hidden w-full items-center gap-2 rounded-lg py-2 text-[11px] font-medium text-faint hover:text-ink lg:flex ${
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
    <div className="min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden overflow-hidden border-r border-line bg-surface/60 backdrop-blur-2xl shadow-[0_12px_36px_-20px_var(--accent-line)] transition-[width,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:block ${
          collapsed ? 'w-[4.75rem]' : 'w-[15.5rem]'
        }`}
      >
        {sidebar(collapsed)}
      </aside>

      <div className={`transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? 'lg:pl-[4.75rem]' : 'lg:pl-[15.5rem]'}`}>
        <header className="sticky top-0 z-20 flex h-[4.5rem] items-center gap-3 border-b border-line bg-canvas/55 px-4 backdrop-blur-2xl transition-colors duration-300 sm:px-7">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="icon-btn lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link to="/dashboard" className="lg:hidden">
            <Wordmark className="h-7" />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/workspace" className="btn btn-primary btn-sm hidden sm:inline-flex">
              <FilePlus2 className="h-3.5 w-3.5" />
              New brief
            </Link>
            <div className="sm:hidden">
              <ThemeToggle compact />
            </div>
            {user && (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-[11px] font-semibold text-accent-strong">
                {initials(user.name)}
              </span>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[76rem] px-4 py-7 sm:px-7 sm:py-10">{children}</main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="fade-in absolute inset-0 bg-[rgba(20,16,32,0.38)] backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="slide-panel relative h-full w-[17rem] border-r border-line bg-surface/75 backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 icon-btn"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebar(false)}
          </div>
        </div>
      )}

      <AppearanceDrawer open={studioOpen} onClose={() => setStudioOpen(false)} />
    </div>
  );
}
