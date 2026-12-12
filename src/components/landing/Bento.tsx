import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckSquare,
  CircleAlert,
  Expand,
  FileText,
  HelpCircle,
  Mail,
  PenLine,
  Send,
  Sparkles,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { runWithViewTransition } from '../../lib/motion';
import { TextScramble } from '../MotionPrimitives';
import { Modal } from '../ui';
import { cursorCardProps } from './cursorMotion';

const WORKFLOW_NODES = [
  '01 Extraction',
  '02 Ambiguity',
  '03 Gaps',
  '04 Document',
  '05 Plan',
  '06 Client Connect',
  '07 Send',
] as const;

const STAGE_VISUALS = [
  {
    eyebrow: '01 · Intelligent Requirement Extraction',
    title: 'Quote-pinned facts, never paraphrased scope.',
    summary: 'Every confirmed item links directly back to the exact sentence in the client message.',
    metrics: ['100% quote traced', 'Zero invented scope', 'Auto categorized'],
  },
  {
    eyebrow: '02 · Ambiguity Detection',
    title: 'Spots subjective adjectives before pricing.',
    summary: 'Flags words like "modern", "clean", or "ASAP" with concrete questions ready to send.',
    metrics: ['Flags 12+ vague cues', 'Drafts clarifying question', 'Preserves tone'],
  },
  {
    eyebrow: '03 · Missing Decision Finder',
    title: 'Catches silent scope gaps before kickoff.',
    summary: 'Surfaces unmentioned constraints—page counts, budget ranges, hosting, and acceptance rules.',
    metrics: ['Tracks open gaps', 'Dependency graph', 'Readiness score'],
  },
  {
    eyebrow: '04 · Structured Project Brief',
    title: 'Nine living sections synced to source truth.',
    summary: 'Anything unconfirmed stays clearly labeled "To be confirmed" until the client replies.',
    metrics: ['9 structured sections', 'Version history', 'Export PDF / Markdown'],
  },
  {
    eyebrow: '05 · Interactive Deliverables & Timeline',
    title: 'Turn approved items into scheduled milestones.',
    summary: 'Separates confirmed deliverables from pending items and pushes events cleanly to Calendar.',
    metrics: ['4 phased milestones', 'Google Calendar links', '.ICS reminders'],
  },
  {
    eyebrow: '06 · Client Connect & Auto-Reminders',
    title: 'Multi-tone drafts with instant reply parsing.',
    summary: 'When clients reply, resolved questions move straight into your brief and refresh drafts.',
    metrics: ['6 communication tones', 'Reply auto-resolver', 'Timed follow-ups'],
  },
  {
    eyebrow: '07 · Verified Delivery, Sign-Off & Protection',
    title: 'Timestamped agreements & scope dispute simulation.',
    summary: 'Clients approve versioned briefs on signed links, and your audit trail defends agreed scope.',
    metrics: ['SHA-256 sign-offs', 'SMTP/Resend audit', '7-stage Dispute Simulator'],
  },
] as const;

function FeatureCard({
  className,
  tone,
  eyebrow,
  title,
  description,
  children,
  invertOnBrand = false,
  selected = false,
  previewOpen = false,
  index = 0,
  onSelect,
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
  selected?: boolean;
  previewOpen?: boolean;
  index?: number;
  onSelect?: () => void;
  driftX?: string;
  driftY?: string;
}) {
  return (
    <article
      {...cursorCardProps}
      data-clip-reveal="circle"
      data-revealed="false"
      onClick={onSelect}
      className={`parallax-scroll-card glass-surface press-card cursor-card ${invertOnBrand ? 'cursor-card-light' : ''} group relative flex cursor-pointer flex-col overflow-hidden rounded-[22px] p-5 transition-all sm:p-6 lg:p-3.5 ${
        selected
          ? 'border-[color:var(--alpha-border-strong)] ring-2 ring-[color:var(--accent-tint)]'
          : 'hover:border-[color:var(--alpha-border-hover)]'
      } ${className ?? ''}`}
      style={
        {
          background: tone ?? 'var(--glass-bg)',
          '--drift-x': driftX,
          '--drift-y': driftY,
          '--reveal-delay': index,
          viewTransitionName: selected && !previewOpen ? 'bento-stage-morph' : undefined,
        } as CSSProperties
      }
    >
      <p className={`landing-text eyebrow !text-[0.625rem] ${invertOnBrand ? '!opacity-80' : ''}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>{eyebrow}</p>
      <h3 className={`landing-text landing-text-d1 mt-1.5 text-[1.18rem] leading-tight lg:mt-1 lg:text-[1rem] ${invertOnBrand ? '' : 'text-ink'}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>
        {title}
      </h3>
      <p className={`landing-text landing-text-d2 mt-1.5 max-w-md text-[0.78rem] leading-snug lg:mt-1 lg:line-clamp-2 lg:text-[0.73rem] ${invertOnBrand ? 'opacity-85' : 'text-muted'}`} style={invertOnBrand ? { color: 'var(--btn-ink)' } : undefined}>{description}</p>
      <div className="landing-text landing-text-d2 mt-4 flex-1 lg:mt-2.5">{children}</div>
    </article>
  );
}

export function Bento({ sectionActive = true, onAdvancePath }: { sectionActive?: boolean; onAdvancePath?: () => void }) {
  const [selectedNode, setSelectedNode] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const activeStage = STAGE_VISUALS[selectedNode] ?? STAGE_VISUALS[0];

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
              <TextScramble as="span" text="A workspace for the" active={sectionActive} durationMs={520} />{' '}
              <span className="oklch-text-gradient italic">
                <TextScramble
                  as="span"
                  text="hard part"
                  active={sectionActive}
                  delayMs={140}
                  durationMs={460}
                  inheritColor
                />
              </span>{' '}
              — the beginning.
            </h2>
          </div>
          <div className="landing-text landing-text-d2 flex flex-wrap items-center gap-3">
            <p className="max-w-sm text-sm leading-relaxed text-muted lg:text-[0.8125rem] lg:leading-snug">
              Select any stage node below to trace how a message turns into agreed delivery.
            </p>
            <button
              type="button"
              onClick={() => runWithViewTransition(() => setPreviewOpen(true))}
              className="btn btn-secondary btn-sm shrink-0"
            >
              <Expand className="h-3.5 w-3.5" /> Inspect stage visual
            </button>
          </div>
        </div>

        {/* Click-path interactive 7-stage node connector */}
        <div className="mt-4 hidden items-center gap-1 rounded-full border border-[color:var(--alpha-border)] bg-[var(--glass-bg)] px-2.5 py-1.5 backdrop-blur-md lg:flex">
          {WORKFLOW_NODES.map((node, idx) => {
            const active = selectedNode === idx;
            const visited = idx <= selectedNode;
            return (
              <div key={node} className="flex flex-1 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedNode(idx)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                    active
                      ? 'nav-pill-active text-accent-strong'
                      : visited
                        ? 'text-ink hover:bg-surface2/70'
                        : 'text-faint hover:text-ink'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      visited ? 'bg-[var(--accent)]' : 'bg-[var(--line-strong)]'
                    }`}
                  />
                  {node}
                </button>
                {idx < WORKFLOW_NODES.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${
                      idx < selectedNode ? 'bg-[var(--accent)]' : 'bg-[var(--alpha-border)]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12 lg:mt-3.5 lg:gap-2.5">
          <FeatureCard
            index={0}
            className="md:col-span-7 lg:col-span-4"
            tone="var(--glass-bg-strong)"
            selected={selectedNode === 0}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(0)}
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
            index={1}
            className="md:col-span-5 lg:col-span-4"
            tone="color-mix(in oklch, var(--surface-2) 78%, transparent)"
            selected={selectedNode === 1}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(1)}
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
            index={2}
            className="md:col-span-4 lg:col-span-4"
            tone="linear-gradient(155deg in oklch, var(--accent-tint) 0%, var(--glass-bg) 100%)"
            selected={selectedNode === 2}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(2)}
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
            index={3}
            className="md:col-span-8 lg:col-span-3"
            selected={selectedNode === 3}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(3)}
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
            index={4}
            className="md:col-span-4 lg:col-span-3"
            tone="linear-gradient(155deg in oklch, var(--accent-tint) 0%, var(--glass-bg) 100%)"
            selected={selectedNode === 4}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(4)}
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
            index={5}
            className="md:col-span-4 lg:col-span-3"
            tone="color-mix(in oklch, var(--surface-2) 78%, transparent)"
            selected={selectedNode === 5}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(5)}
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
            index={6}
            className="md:col-span-4 lg:col-span-3"
            tone="linear-gradient(145deg in oklch, var(--btn-bg, #c8b5eb) 0%, color-mix(in oklch, var(--surface-2) 76%, var(--rose)) 100%)"
            invertOnBrand
            selected={selectedNode === 6}
            previewOpen={previewOpen}
            onSelect={() => setSelectedNode(6)}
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
          className="glass-surface cursor-card mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 lg:mt-3 lg:px-4 lg:py-2.5"
        >
          <div className="landing-text landing-text-d2 flex items-center gap-2.5">
            <PenLine className="h-4 w-4 text-accent" />
            <p className="text-sm text-ink">Everything stays editable. Nothing is assumed on your behalf.</p>
          </div>
          <div className="landing-text landing-text-d2 flex flex-wrap items-center gap-3">
            {onAdvancePath && (
              <button
                type="button"
                onClick={onAdvancePath}
                className="btn btn-soft btn-sm !py-1.5 text-xs"
              >
                Next step: Start <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <a href="/register" className="group inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong">
              Try the workspace
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </div>
      <Modal
        open={previewOpen}
        onClose={() => runWithViewTransition(() => setPreviewOpen(false))}
        title="Workflow visual spotlight"
        description="Interactive circular clip-path transitions preserve aspect ratio across stages."
        wide
      >
        <div
          key={selectedNode}
          className="clip-visual-reveal relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-[color:var(--alpha-border-strong)] p-5 sm:p-7"
          style={{
            background:
              'linear-gradient(135deg in oklch, color-mix(in oklch, var(--brand) 26%, var(--surface)) 0%, color-mix(in oklch, var(--sage) 20%, var(--surface)) 54%, color-mix(in oklch, var(--surface-2) 90%, var(--rose)) 100%)',
            viewTransitionName: previewOpen ? 'bento-stage-morph' : undefined,
          }}
        >
          <div className="flex h-full flex-col justify-between">
            <div>
              <span className="chip chip-accent !text-[10px]">{activeStage.eyebrow}</span>
              <h3 className="mt-3 text-xl text-ink sm:text-2xl">{activeStage.title}</h3>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted sm:text-sm">
                {activeStage.summary}
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {activeStage.metrics.map((metric) => (
                <div
                  key={metric}
                  className="glass-surface rounded-xl border border-[color:var(--alpha-border)] px-3 py-2.5 text-xs font-medium text-ink"
                >
                  {metric}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedNode((prev) => (prev - 1 + WORKFLOW_NODES.length) % WORKFLOW_NODES.length)}
            className="btn btn-secondary btn-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Previous stage
          </button>
          <span className="font-mono text-xs text-muted">
            0{selectedNode + 1} / 0{WORKFLOW_NODES.length}
          </span>
          <button
            type="button"
            onClick={() => setSelectedNode((prev) => (prev + 1) % WORKFLOW_NODES.length)}
            className="btn btn-primary btn-sm"
          >
            Next stage <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </Modal>
    </section>
  );
}
