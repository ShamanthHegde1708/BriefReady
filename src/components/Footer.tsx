import { Link } from 'react-router-dom';
import { Wordmark } from './Brand';

export function Footer() {
  return (
    <footer>
      <div className="mx-auto max-w-[78rem] px-5 py-10 sm:px-8 lg:py-4">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="landing-text max-w-sm">
            <Wordmark className="h-8" />
            <p className="mt-3 text-sm leading-relaxed text-muted lg:mt-2 lg:text-[0.8125rem]">
              Less guessing. Better beginnings. BriefReady helps you ask the right questions before the work
              begins.
            </p>
          </div>
          <div className="landing-text landing-text-d1 flex flex-wrap gap-12 text-sm lg:text-[0.8125rem]">
            <div>
              <p className="eyebrow mb-3">Product</p>
              <ul className="space-y-2 text-muted">
                <li>
                  <Link className="hover:text-ink" to="/#how-it-works">How it works</Link>
                </li>
                <li>
                  <Link className="hover:text-ink" to="/#features">Features</Link>
                </li>
                <li>
                  <Link className="hover:text-ink" to="/workspace">Open workspace</Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="eyebrow mb-3">Account</p>
              <ul className="space-y-2 text-muted">
                <li>
                  <Link className="hover:text-ink" to="/login">Sign in</Link>
                </li>
                <li>
                  <Link className="hover:text-ink" to="/register">Create an account</Link>
                </li>
                <li>
                  <Link className="hover:text-ink" to="/settings">Appearance</Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="landing-text landing-text-d2 mt-10 flex flex-col gap-2 border-t border-line pt-4 text-xs text-faint sm:flex-row sm:items-center sm:justify-between lg:mt-4 lg:pt-3">
          <p>© {new Date().getFullYear()} BriefReady. Built for calmer project beginnings.</p>
          <p>BriefReady doesn&apos;t guess what your client wants. It helps you ask the right questions.</p>
        </div>
      </div>
    </footer>
  );
}
