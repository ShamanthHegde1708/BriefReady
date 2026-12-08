import { ArrowLeft, Coffee, Compass, Home, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Brand';

interface ErrorPageProps {
  kind?: 'not-found' | 'error';
  error?: Error | null;
  onReset?: () => void;
}

function EditorialIllustration({ isNotFound }: { isNotFound: boolean }) {
  return (
    <div className="relative mx-auto flex h-36 w-52 items-center justify-center select-none" aria-hidden="true">
      {/* Ambient soft glow */}
      <div
        className="absolute h-28 w-28 rounded-full opacity-70 blur-2xl"
        style={{ background: 'var(--accent-tint)' }}
      />

      <svg
        viewBox="0 0 220 150"
        className="relative h-full w-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft tilted back sheet */}
        <rect
          x="44"
          y="22"
          width="116"
          height="104"
          rx="16"
          transform="rotate(-7 44 22)"
          fill="var(--surface-2)"
          stroke="var(--line)"
          strokeWidth="1.5"
        />

        {/* Main brief sheet */}
        <rect
          x="56"
          y="20"
          width="118"
          height="106"
          rx="16"
          fill="var(--surface)"
          stroke="var(--line-strong, var(--line))"
          strokeWidth="1.5"
        />

        {/* Folded corner highlight */}
        <path
          d="M152 20 L174 42 L158 42 C154.686 42 152 39.314 152 36 Z"
          fill="var(--accent-tint)"
          stroke="var(--line)"
          strokeWidth="1.2"
        />

        {/* Calm document lines */}
        <rect x="74" y="42" width="38" height="6" rx="3" fill="var(--accent)" fillOpacity="0.85" />
        <rect x="74" y="57" width="80" height="5" rx="2.5" fill="var(--line)" />
        <rect x="74" y="69" width="62" height="5" rx="2.5" fill="var(--line)" />

        {isNotFound ? (
          <>
            {/* Dotted open-question path & compass badge */}
            <path
              d="M74 92 C92 92, 98 84, 114 84 C126 84, 132 94, 146 94"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />
            <circle cx="148" cy="94" r="5" fill="var(--warn-dot)" />
            <circle cx="74" cy="92" r="4" fill="var(--ok-dot)" />
          </>
        ) : (
          <>
            {/* Calm coffee-break / gentle wave doodle */}
            <path
              d="M74 92 Q86 82 98 92 T122 92 T146 92"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="82" cy="108" r="3" fill="var(--ok-dot)" />
            <rect x="92" y="105.5" width="44" height="5" rx="2.5" fill="var(--accent-tint)" />
          </>
        )}

        {/* Floating soft badge chip */}
        <g transform="translate(132, 8)">
          <rect
            x="0"
            y="0"
            width="68"
            height="24"
            rx="12"
            fill="var(--surface)"
            stroke="var(--accent-line, var(--line))"
            strokeWidth="1.5"
          />
          <circle cx="14" cy="12" r="4" fill={isNotFound ? 'var(--warn-dot)' : 'var(--accent)'} />
          <text
            x="24"
            y="15.5"
            fill="var(--ink)"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--font-mono, monospace)"
          >
            {isNotFound ? '404' : 'PAUSED'}
          </text>
        </g>

        {/* Decorative subtle sparkles */}
        <circle cx="32" cy="52" r="3" fill="var(--accent)" fillOpacity="0.45" />
        <circle cx="192" cy="86" r="2.5" fill="var(--ok-dot)" fillOpacity="0.65" />
        <circle cx="42" cy="116" r="2" fill="var(--warn-dot)" fillOpacity="0.7" />
      </svg>
    </div>
  );
}

export function ErrorPage({ kind = 'error', error, onReset }: ErrorPageProps) {
  const isNotFound = kind === 'not-found';

  const handleRetry = () => {
    if (onReset) {
      onReset();
      return;
    }
    window.location.reload();
  };

  return (
    <div className="relative flex min-h-screen flex-col px-5 py-6 sm:px-8">
      <div aria-hidden="true" className="app-ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <header className="mx-auto flex w-full max-w-[78rem] items-center justify-between">
        <Wordmark to="/" className="h-8" />
        <Link to="/workspace" onClick={onReset} className="btn btn-secondary btn-sm">
          Open workspace
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center py-10">
        <section className="interactive-card reveal relative w-full overflow-hidden rounded-[26px] border border-line bg-surface p-7 text-center shadow-[var(--shadow-soft)] sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full opacity-55 blur-3xl"
            style={{ background: 'var(--accent-tint)' }}
          />

          <EditorialIllustration isNotFound={isNotFound} />

          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-3 py-1 text-[11px] font-medium text-accent-strong">
            {isNotFound ? (
              <>
                <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Off the map · Blank page
              </>
            ) : (
              <>
                <Coffee className="h-3.5 w-3.5" aria-hidden="true" /> Brief pause · Quick breather
              </>
            )}
          </div>

          <h1 className="mt-4 font-heading text-[1.85rem] leading-tight text-ink sm:text-[2.2rem]">
            {isNotFound ? "We couldn't find that page." : 'An unexpected error occurred.'}
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            {isNotFound
              ? 'This corner of the notebook is blank — the link might have moved or stepped out for coffee. Your briefs and drafts are safe right where you left them.'
              : 'BriefReady ran into a small creative detour while drawing this view. Take a breath — nothing on your account was changed or lost.'}
          </p>

          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-3.5 py-2 text-[11px] font-medium text-[color:var(--ok-ink)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Your saved briefs, client questions, and settings are untouched.
          </div>

          {!isNotFound && error?.message && (
            <details className="mx-auto mt-5 max-w-md rounded-xl border border-line bg-surface2/70 px-4 py-2.5 text-left">
              <summary className="cursor-pointer text-[11px] font-medium text-muted hover:text-ink">
                Technical note (optional)
              </summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11px] text-faint">
                {error.message}
              </pre>
            </details>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {!isNotFound && (
              <button type="button" onClick={handleRetry} className="btn btn-primary btn-sm">
                <RefreshCw className="h-3.5 w-3.5" /> Try again
              </button>
            )}
            <Link
              to="/workspace"
              onClick={onReset}
              className={isNotFound ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to workspace
            </Link>
            <Link to="/" onClick={onReset} className="btn btn-ghost btn-sm">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
