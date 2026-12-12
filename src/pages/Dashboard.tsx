import { ArrowRight, FileText, Mail, Plus, Search, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KineticHeading } from '../components/MotionPrimitives';
import { EmptyState, ProfileAvatar, RollingNumber } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { BRIEF_STATUS, EMAIL_STATUS, relativeTime } from '../lib/format';
import { navigateWithViewTransition } from '../lib/motion';
import type { BriefRecord, EmailRecord } from '../lib/records';
import type { ClientQuestion } from '../types';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<{ emails: EmailRecord[] }>('/emails'),
    ])
      .then(([briefData, emailData]) => {
        if (cancelled) return;
        setBriefs(briefData.briefs);
        setEmails(emailData.emails);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const confirmed = briefs.reduce((total, brief) => total + (brief.analysis?.confirmed.length ?? 0), 0);
    const pending = briefs.reduce(
      (total, brief) => total + (brief.analysis?.unclear.length ?? 0) + (brief.analysis?.missing.length ?? 0),
      0,
    );
    return {
      briefs: briefs.length,
      confirmed,
      pending,
      sent: emails.filter((email) => email.status === 'sent').length,
    };
  }, [briefs, emails]);

  const openQuestions = useMemo(() => {
    const items: (ClientQuestion & { briefTitle: string; briefId: string })[] = [];
    for (const brief of briefs) {
      for (const question of brief.questions ?? []) {
        if (question.priority === 'high') items.push({ ...question, briefTitle: brief.title, briefId: brief.id });
      }
    }
    return items.slice(0, 5);
  }, [briefs]);

  const visibleBriefs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return briefs
      .filter(
        (brief) =>
          !term ||
          brief.title.toLowerCase().includes(term) ||
          brief.originalRequest.toLowerCase().includes(term),
      )
      .slice(0, 5);
  }, [briefs, search]);

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-8">
      <section className="interactive-card reveal relative overflow-hidden rounded-[26px] border border-line bg-surface px-6 py-7 sm:px-8 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-orb pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-75 blur-3xl"
          style={{ background: 'var(--brand)', '--orb-x': '18px', '--orb-y': '-14px' } as CSSProperties}
        />
        <div
          aria-hidden="true"
          className="pointer-orb pointer-events-none absolute -bottom-24 right-32 h-56 w-56 rounded-full opacity-45 blur-3xl"
          style={{ background: 'var(--sage)', '--orb-x': '-14px', '--orb-y': '14px' } as CSSProperties}
        />
        <div
          aria-hidden="true"
          className="pointer-orb pointer-events-none absolute -left-16 bottom-0 h-44 w-44 rounded-full opacity-35 blur-3xl"
          style={{ background: 'var(--peach)', '--orb-x': '-10px', '--orb-y': '-10px' } as CSSProperties}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">
              {greeting()}, {firstName}
            </p>
            <h1 className="mt-2 text-[2.1rem] leading-[1.08] text-ink sm:text-[2.6rem]">
              <KineticHeading as="span" text="Let's make things clearer." triggerOnView={false} />
            </h1>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-muted">
              Your briefs, client questions, and conversations — gathered in one calm place.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link to="/workspace" className="btn btn-primary btn-sm">
                <Plus className="h-4 w-4" /> Create new brief
              </Link>
              <Link to="/client-connect" className="btn btn-secondary btn-sm">
                <Mail className="h-4 w-4" /> Client Connect
              </Link>
            </div>
          </div>

          <Link
            to="/profile"
            aria-label="Open profile"
            title="Profile & business card"
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface2/70 px-4 py-3 transition-colors hover:border-[color:var(--accent-line)] hover:bg-surface2"
          >
            <ProfileAvatar name={user?.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink">{user?.name}</p>
              <p className="truncate text-[11px] text-faint">{user?.email}</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Real data only */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total briefs', value: stats.briefs, tone: 'var(--accent-tint)', icon: FileText, hint: 'Saved in your workspace' },
          { label: 'Confirmed requirements', value: stats.confirmed, tone: 'var(--ok-bg)', icon: Sparkles, hint: 'Each tied to a quote' },
          { label: 'Pending clarifications', value: stats.pending, tone: 'var(--warn-bg)', icon: Search, hint: 'Unclear or missing' },
          { label: 'Emails sent', value: stats.sent, tone: 'var(--alert-bg)', icon: Mail, hint: 'Accepted by provider' },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          const revealClass = idx === 1 ? 'reveal-2' : idx === 2 ? 'reveal-3' : idx === 3 ? 'reveal-4' : '';
          return (
            <div key={stat.label} className={`interactive-card interactive-tilt reveal ${revealClass} group rounded-2xl border border-line bg-surface p-4`}>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-muted">{stat.label}</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110" style={{ background: stat.tone }}>
                  <Icon className="h-3.5 w-3.5 text-ink" />
                </span>
              </div>
              <p className="mt-2 font-mono text-[1.8rem] leading-none text-ink">
                {loading ? <span className="skeleton inline-block h-7 w-10" /> : <RollingNumber value={stat.value} />}
              </p>
              <p className="mt-1.5 text-[10px] text-faint">{stat.hint}</p>
            </div>
          );
        })}
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl text-ink">
              <KineticHeading as="span" text="Recent briefs" triggerOnView />
            </h2>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search projects…"
                aria-label="Search projects"
                className="input !py-1.5 !pl-8 text-xs sm:w-56"
              />
            </div>
          </div>

          <div className="mt-3">
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((row) => (
                  <div
                    key={row}
                    className="flex items-center gap-4 rounded-2xl border border-[color:var(--alpha-border)] bg-surface px-4 py-3.5"
                  >
                    <div className="skeleton h-9 w-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="skeleton h-3.5 w-2/5 rounded" />
                      <div className="skeleton h-2.5 w-3/5 rounded" />
                    </div>
                    <div className="skeleton h-5 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : briefs.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="Every project starts somewhere."
                description="Paste your first client request. BriefReady will show you what is confirmed, what is unclear, and what to ask next."
                action={
                  <Link to="/workspace" className="btn btn-primary btn-sm">
                    Paste your first request <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
            ) : visibleBriefs.length === 0 ? (
              <div className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-sm text-muted">
                No projects match “{search}”.
              </div>
            ) : (
              <ul className="fade-in space-y-2">
                {visibleBriefs.map((brief, idx) => {
                  const meta = BRIEF_STATUS[brief.status] ?? BRIEF_STATUS.draft;
                  return (
                    <li
                      key={brief.id}
                      className="stagger-item"
                      style={{ '--stagger-index': idx } as CSSProperties}
                    >
                      <Link
                        to={`/workspace?brief=${brief.id}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          const cardEl = e.currentTarget;
                          cardEl.style.viewTransitionName = 'brief-morph-card';
                          const titleEl = cardEl.querySelector<HTMLElement>('[data-morph-title]');
                          if (titleEl) titleEl.style.viewTransitionName = 'brief-morph-title';
                          navigateWithViewTransition(navigate, `/workspace?brief=${brief.id}`, brief.id);
                        }}
                        className="interactive-card interactive-tilt spring-interactive press-card group flex items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface2 text-accent-strong transition-transform duration-200 group-hover:scale-105">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p data-morph-title className="truncate text-sm font-medium text-ink">{brief.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-faint">
                            {brief.analysis?.confirmed.length ?? 0} confirmed ·{' '}
                            {(brief.analysis?.unclear.length ?? 0) + (brief.analysis?.missing.length ?? 0)} open · edited{' '}
                            {relativeTime(brief.updatedAt)}
                          </p>
                        </div>
                        <span
                          className={`chip !text-[10px] ${
                            meta.tone === 'ok' ? 'chip-ok' : meta.tone === 'warn' ? 'chip-warn' : meta.tone === 'accent' ? 'chip-accent' : ''
                          }`}
                        >
                          {meta.label}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {briefs.length > 0 && (
              <Link to="/briefs" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent-strong">
                View all {briefs.length} briefs <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </section>

        <aside className="space-y-5 lg:col-span-4">
          <section className="interactive-card rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-ink">Waiting on clients</h2>
              <span className="font-mono text-[10px] text-faint">
                <RollingNumber value={openQuestions.length} />
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {loading ? (
                <div className="space-y-2">
                  {[0, 1].map((row) => (
                    <div key={row} className="rounded-lg border border-[color:var(--alpha-border)] bg-surface2/45 p-3">
                      <div className="skeleton h-3 w-4/5 rounded" />
                      <div className="skeleton mt-2 h-2.5 w-2/5 rounded" />
                    </div>
                  ))}
                </div>
              ) : openQuestions.length === 0 ? (
                <p className="text-[11px] leading-relaxed text-faint">No high-priority questions open. A rare and lovely thing.</p>
              ) : null}
              {!loading &&
                openQuestions.map((question, idx) => (
                  <Link
                    key={`${question.briefId}-${question.id}`}
                    to={`/workspace?brief=${question.briefId}`}
                    style={{ '--stagger-index': idx } as CSSProperties}
                    className="stagger-item press-card block rounded-lg border border-line bg-surface2/60 px-3 py-2 transition-colors duration-200 hover:border-accent-line hover:bg-surface2"
                  >
                    <p className="line-clamp-2 text-[11px] leading-snug text-ink">{question.question}</p>
                    <p className="mt-1 truncate text-[9px] text-faint">{question.briefTitle}</p>
                  </Link>
                ))}
            </div>
          </section>

          <section className="interactive-card rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-ink">Communication</h2>
              <Link to="/client-connect" className="text-[10px] font-medium text-accent-strong">
                Open
              </Link>
            </div>
            <div className="mt-3 space-y-2">
              {emails.length === 0 && (
                <p className="text-[11px] leading-relaxed text-faint">No emails yet. Drafts and sent messages appear here.</p>
              )}
              {emails.slice(0, 4).map((email) => {
                const meta = EMAIL_STATUS[email.status] ?? EMAIL_STATUS.draft;
                return (
                  <div key={email.id} className="rounded-lg border border-line bg-surface2/60 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink">{email.subject || '(no subject)'}</p>
                      <span
                        className={`chip !py-0 !text-[9px] ${
                          meta.tone === 'ok' ? 'chip-ok' : meta.tone === 'warn' ? 'chip-warn' : meta.tone === 'alert' ? 'chip-alert' : ''
                        }`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-faint">
                      {email.to || 'no recipient yet'} · {relativeTime(email.sentAt ?? email.updatedAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
