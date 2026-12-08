import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Wordmark } from './Brand';
import { CursorCustomizerButton } from './CursorCustomizer';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/#features', label: 'Features' },
  { href: '/#about', label: 'About' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'border-b border-line/60 bg-canvas/55 backdrop-blur-2xl shadow-[0_8px_30px_-18px_var(--accent-line)]'
          : 'border-b border-transparent bg-canvas/25 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-[4.5rem] max-w-[78rem] items-center gap-3 px-4 sm:gap-6 sm:px-8">
        <Wordmark to="/" className="h-8" />

        <nav className="ml-4 hidden items-center gap-7 text-[0.8125rem] font-medium text-muted lg:flex">
          {LINKS.map((link) => (
            <Link key={link.href} to={link.href} className="nav-link-reactive transition-colors hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden items-center gap-2 sm:flex">
            <CursorCustomizerButton />
            <ThemeToggle />
          </div>

          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm ml-1">
              Open workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="nav-link-reactive hidden rounded-full px-3 py-2 text-[0.8125rem] font-medium text-muted transition-colors hover:text-ink sm:inline-flex">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="icon-btn lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fade-in max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-line bg-surface/85 px-4 py-4 backdrop-blur-2xl sm:px-5 lg:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface2"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface2">
                  Dashboard
                </Link>
                <Link to="/profile" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface2">
                  Profile &amp; Business Card
                </Link>
              </>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface2">
                Login
              </Link>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <span className="text-xs text-muted">Appearance</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
