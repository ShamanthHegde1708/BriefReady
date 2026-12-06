import { ArrowRight, ArrowUpRight, Check, FileText, Quote } from 'lucide-react';
import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Brand';
import { ThemeToggle } from '../components/ThemeToggle';

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: ReactNode;
  statement: string;
  children: ReactNode;
  footer: ReactNode;
  variant: 'login' | 'register' | 'recover';
}

const COLLAGE = {
  login: {
    quote: 'Good work starts with a clear understanding.',
    caption: 'Welcome back to calmer starts.',
    accent: 'var(--lav)',
  },
  register: {
    quote: 'The best briefs begin with better questions.',
    caption: 'Less guessing. Better beginnings.',
    accent: 'var(--sage)',
  },
  recover: {
    quote: 'Every lock has a calm way back in.',
    caption: 'We will email you a secure reset link.',
    accent: 'var(--powder)',
  },
} as const;

export function AuthLayout({ eyebrow, title, subtitle, statement, children, footer, variant }: AuthLayoutProps) {
  const collage = COLLAGE[variant];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      {/* Editorial panel */}
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface2 p-10 lg:flex lg:flex-col xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-1/3 h-[26rem] w-[26rem] rounded-full opacity-70 blur-[80px]"
          style={{ background: `radial-gradient(circle, ${collage.accent}, transparent 68%)` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-20 h-[24rem] w-[24rem] rounded-full opacity-50 blur-[80px]"
          style={{ background: 'radial-gradient(circle, var(--butter), transparent 70%)' }}
        />

        <div className="relative flex items-center justify-between">
          <Wordmark to="/" className="h-8" />
          <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink">
            Back to site <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative my-auto max-w-lg py-12">
          <h2 className="text-[2.5rem] leading-[1.08] text-ink xl:text-[3.1rem]">
            {collage.quote.split(' ').map((word, index) => (
              <span key={`${word}-${index}`} className={index % 7 === 4 ? 'italic text-accent-strong' : undefined}>
                {word}{' '}
              </span>
            ))}
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">{statement}</p>

          <div className="relative mt-12 max-w-sm">
            <div
              aria-hidden="true"
              className="absolute inset-0 -rotate-3 rounded-[18px] border border-line bg-surface/70"
            />
            <div className="paper-sheet relative rotate-[1.2deg] p-5">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  <FileText className="h-3 w-3 text-accent" /> Project brief
                </span>
                <span className="font-mono text-[9px] text-faint">draft · autosaved</span>
              </div>
              <p className="mt-3 text-sm font-medium text-ink">Northline website</p>
              <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                <Quote className="mt-0.5 h-3 w-3 shrink-0 text-ok" />
                “I need a modern e-commerce website for my clothing brand.”
              </p>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <span className="rounded-md border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-2 py-1 text-[10px] text-[color:var(--ok-ink)]">
                  ✓ 4 confirmed
                </span>
                <span className="rounded-md border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] px-2 py-1 text-[10px] text-[color:var(--warn-ink)]">
                  ? 3 unclear
                </span>
                <span className="rounded-md border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-2 py-1 text-[10px] text-[color:var(--alert-ink)]">
                  ! 4 missing
                </span>
                <span className="rounded-md border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-2 py-1 text-[10px] text-[color:var(--accent-strong)]">
                  ✦ ready
                </span>
              </div>
            </div>
            <div className="absolute -bottom-4 -right-3 rotate-[-3deg]">
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-medium text-muted shadow-sm">
                <Check className="h-3 w-3 text-ok" /> {collage.caption}
              </span>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between text-[11px] text-faint">
          <span>Less guessing. Better beginnings.</span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            Secure session
          </span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:min-h-0 lg:justify-center lg:py-12 xl:px-20">
        <div className="flex items-center justify-between lg:hidden">
          <Wordmark to="/" className="h-7" />
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-[26rem] py-10 lg:py-0">
          <div className="hidden justify-end lg:flex">
            <ThemeToggle />
          </div>
          <p className="eyebrow mt-6 lg:mt-10">{eyebrow}</p>
          <h1 className="mt-3 text-[2.1rem] leading-[1.1] text-ink sm:text-[2.4rem]">{title}</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">{subtitle}</p>

          <div className="mt-8">{children}</div>

          <div className="mt-7 flex items-center gap-2 text-xs text-faint">
            <ArrowRight className="h-3.5 w-3.5" />
            {footer}
          </div>
        </div>
      </main>
    </div>
  );
}
