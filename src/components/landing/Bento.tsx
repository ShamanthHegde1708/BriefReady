import {
  ArrowRight,
  Check,
  CheckSquare,
  CircleAlert,
  FileText,
  HelpCircle,
  Mail,
  PenLine,
  Send,
  Sparkles,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { cursorCardProps } from './cursorMotion';

function FeatureCard({
  className,
  tone,
  eyebrow,
  title,
  description,
  children,
  invertOnBrand = false,
  driftX = '0px',
  driftY = '0px',
}: {
  className?: string;
  tone?: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  invertOnBrand?: boolean;
  driftX?: string;
  driftY?: string;
}) {
  return (
    <article
      {...cursorCardProps}
      className={`cursor-card ${invertOnBrand ? 'cursor-card-light' : ''} group relative flex flex-col overflow-hidden rounded-[22px] border border-line p-5 hover:border-[color:var(--accent-line)] sm:p-6 lg:p-3.5 ${className ?? ''}`}
      style={{ background: tone ?? 'var(--surface)', '--drift-x': driftX, '--drift-y': driftY } as CSSProperties}
    >
      <p className={`landing-text eyebrow !text-[0.625rem] ${invertOnBrand ? '!opacity-80' : ''}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>{eyebrow}</p>
      <h3 className={`landing-text landing-text-d1 mt-1.5 text-[1.18rem] leading-tight lg:mt-1 lg:text-[1rem] ${invertOnBrand ? '' : 'text-ink'}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>{title}</h3>
      <p className={`landing-text landing-text-d2 mt-1.5 max-w-md text-[0.78rem] leading-snug lg:mt-1 lg:line-clamp-2 lg:text-[0.73rem] ${invertOnBrand ? 'opacity-85' : 'text-muted'}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>{description}</p>
      <div className="landing-text landing-text-d2 mt-4 flex-1 lg:mt-2.5">{children}</div>
    </article>
  );
}

export function Bento() {
  return (
    <section id="features" className="relative py-12 lg:py-2">
      <div className="mx-auto max-w-[78rem] px-5 sm:px-8">
        <div
          className="cursor-depth flex flex-wrap items-end justify-between gap-4"
          style={{ '--depth-x': '-3px', '--depth-y': '-2px' } as CSSProperties}
        >
          <div className="max-w-xl">
            <p className="landing-text eyebrow">Everything before the build</p>
            <h2 className="landing-text landing-text-d1 mt-2 text-[2rem] leading-[1.1] text-ink sm:text-[2.15rem] lg:mt-1.5">
              A workspace for the <span className="italic text-accent-strong">hard part</span> — the beginning.
            </h2>
          </div>
          <p className="landing-text landing-text-d2 max-w-sm text-sm leading-relaxed text-muted lg:text-[0.8125rem] lg:leading-snug">
            Not another AI dashboard. A quiet set of tools for turning a client&apos;s message into something
            you can both trust.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12 lg:mt-3.5 lg:gap-2.5">
          <FeatureCard
            className="md:col-span-7 lg:col-span-4"
            tone="var(--surface)"
            driftX="-4px"
            driftY="-3px"
            eyebrow="01 · Extraction"
            title="Intelligent requirement extraction"
            description="Pulls only the requirements the client actually stated, each one pinned to its exact supporting quotation."
          >
            <div className="space-y-1.5">
              <div className="rounded-xl border border-[color:var(--accent-line)] bg-surface2/70 p-3 lg:p-2">
                <div className="flex items-center gap-2">
                  <span className="chip chip-ok !py-0.5">
                    <Check className="h-3 w-3" /> Confirmed
                  </span>
                  <span className="text-[11px] text-faint">Pages</span>
                </div>
                <p className="mt-1 text-sm font-medium text-ink lg:text-[0.8125rem]">E-commerce website</p>
                <p className="font-mono mt-0.5 text-[10px] text-[color:var(--ok-ink)]">
                  &ldquo;I need a modern e-commerce website&rdquo;
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Product pages', 'Shopping cart', 'Mobile-friendly'].map((item) => (
                  <span key={item} className="rounded-lg border border-line bg-surface2/80 px-2 py-0.5 text-[10px] text-ink">
                    ✓ {item}
                  </span>
                ))}
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-5 lg:col-span-4"
            tone="var(--surface-2)"
            driftX="0px"
            driftY="-4px"
            eyebrow="02 · Ambiguity"
            title="Ambiguity detection"
            description="Flags subjective words and explains precisely why they need a conversation."
          >
            <div className="space-y-1.5">
              {[
                ['“modern”', 'Which visual direction?'],
                ['“nice design”', 'Subjective, no references.'],
                ['“ASAP”', 'No actual deadline.'],
              ].map(([word, why]) => (
                <div key={word} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/85 px-2.5 py-2 lg:py-1.5">
                  <span className="font-mono text-[11px] text-accent-strong line-through decoration-[color:var(--accent)]">
                    {word}
                  </span>
                  <span className="truncate text-[10px] text-muted">{why}</span>
                </div>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4 lg:col-span-4 !border-[color:var(--accent-line)]"
            tone="var(--accent-tint)"
            driftX="4px"
            driftY="-3px"
            eyebrow="03 · Gaps"
            title="Missing decision finder"
            description="Surfaces the decisions nobody mentioned — before they turn into change requests."
          >
            <ul className="space-y-1.5">
              {['Page count', 'Budget range', 'Acceptance criteria'].map((item) => (
                <li key={item} className="flex items-center gap-2 rounded-lg border border-[color:var(--accent-line)] bg-surface/85 px-2.5 py-2 text-[11px] text-ink lg:py-1.5">
                  <CircleAlert className="h-3 w-3 shrink-0 text-accent-strong" />
                  {item}
                  <span className="ml-auto font-mono text-[9px] uppercase tracking-wide text-accent-strong">
                    open
                  </span>
                </li>
              ))}
            </ul>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-8 lg:col-span-3"
            driftX="-5px"
            driftY="3px"
            eyebrow="04 · Document"
            title="Editable, Notion-style project brief"
            description="Nine sections generated from confirmed facts. Unresolved fields stay honestly marked “To be confirmed”."
          >
            <div className="rounded-xl border border-line bg-surface2/70 p-3 lg:p-2">
              <div className="flex items-center gap-2 border-b border-line pb-2 lg:pb-1.5">
                <FileText className="h-3.5 w-3.5 text-accent" />
                <span className="truncate text-[11px] font-medium text-ink">Northline · brief</span>
                <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-faint">
                  <Check className="h-3 w-3 text-ok" /> saved
                </span>
              </div>
              <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2 lg:mt-1.5 lg:gap-1">
                {[
                  ['01 Scope', 'E-commerce'],
                  ['02 Features', 'Cart, pages'],
                  ['03 Timeline', 'To be confirmed'],
                  ['04 Sign-off', 'To be confirmed'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md bg-surface px-2 py-1.5 lg:py-1">
                    <p className="text-[9px] uppercase tracking-wide text-faint">{label}</p>
                    <p className={`truncate text-[10px] ${value.startsWith('To be') ? 'italic text-[color:var(--warn-ink)]' : 'text-ink'}`}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4 lg:col-span-3 !border-[color:var(--accent-line)]"
            tone="var(--accent-tint)"
            driftX="-2px"
            driftY="4px"
            eyebrow="05 · Plan"
            title="Interactive deliverables"
            description="A checklist built only from what is confirmed, with pending items kept separate."
          >
            <div className="space-y-2 rounded-xl border border-[color:var(--accent-line)] bg-surface/85 p-3.5 lg:space-y-1.5 lg:p-2.5">
              {[
                ['Storefront design', true],
                ['Product page templates', true],
                ['Payment integration', false],
              ].map(([label, checked]) => (
                <div key={String(label)} className="flex items-center gap-2">
                  {checked ? (
                    <CheckSquare className="check-pop h-4 w-4 text-accent-strong" />
                  ) : (
                    <span className="h-4 w-4 rounded-[4px] border border-linestrong" />
                  )}
                  <span className={`text-[11px] ${checked ? 'text-faint line-through' : 'text-ink'}`}>{label}</span>
                </div>
              ))}
              <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-[10px] text-faint lg:mt-1.5 lg:pt-1.5">
                <HelpCircle className="h-3 w-3" /> 2 pending client confirmation
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4 lg:col-span-3"
            tone="var(--surface-2)"
            driftX="2px"
            driftY="4px"
            eyebrow="06 · Client Connect"
            title="AI email drafting"
            description="Turns open questions into a professional clarification email in six tones."
          >
            <div className="rounded-xl border border-line bg-surface/90 p-3.5 lg:p-2.5">
              <div className="flex items-center gap-1.5 text-[10px] text-muted">
                <Mail className="h-3 w-3" /> A few quick questions…
              </div>
              <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-ink lg:mt-1.5 lg:line-clamp-2">
                Hi Jordan, thank you for sharing your website requirements. Before we finalise scope, I&apos;d
                love to clarify a few details…
              </p>
              <div className="mt-3 flex flex-wrap gap-1 lg:mt-2">
                {['Professional', 'Friendly', 'Concise'].map((tone, index) => (
                  <span
                    key={tone}
                    className={`rounded-full px-2 py-0.5 text-[9px] ${
                      index === 0 ? 'bg-[var(--btn-bg,var(--accent-strong))] text-[var(--btn-ink,var(--on-accent))] font-medium' : 'border border-line text-faint'
                    }`}
                  >
                    {tone}
                  </span>
                ))}
              </div>
            </div>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-4 lg:col-span-3 !border-[color:var(--accent-line)]"
            tone="linear-gradient(145deg, var(--btn-bg, #c8b5eb) 0%, var(--surface-2) 100%)"
            invertOnBrand
            driftX="5px"
            driftY="3px"
            eyebrow="07 · Send"
            title="Direct client communication"
            description="Preview, confirm, and send from BriefReady. Every sent email is kept in your history."
          >
            <div className="rounded-xl border border-black/10 bg-white/60 p-3.5 backdrop-blur-sm lg:p-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2c5a41] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-[#1b112e]">
                    Your questions are on their way.
                  </p>
                  <p className="text-[9px] text-[#3a2a5c]">
                    Accepted by the email provider · just now
                  </p>
                </div>
                <Send className="ml-auto h-3.5 w-3.5 text-[#3a2a5c]" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[10px] font-medium opacity-85 lg:mt-2" style={{ color: 'var(--btn-ink)' }}>
              <Sparkles className="h-3 w-3" /> No “sent” claims without provider acceptance.
            </div>
          </FeatureCard>
        </div>

        <div
          {...cursorCardProps}
          data-card-tilted="false"
          style={{ '--drift-x': '2px', '--drift-y': '2px' } as CSSProperties}
          className="cursor-card mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4 hover:border-[color:var(--accent-line)] lg:mt-3 lg:px-4 lg:py-2.5"
        >
          <div className="landing-text landing-text-d2 flex items-center gap-2.5">
            <PenLine className="h-4 w-4 text-accent" />
            <p className="text-sm text-ink">Everything stays editable. Nothing is assumed on your behalf.</p>
          </div>
          <a href="/register" className="landing-text landing-text-d2 group inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong">
            Try the workspace
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
