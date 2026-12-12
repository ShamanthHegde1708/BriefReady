import {
  ArrowRight,
  Check,
  CheckCircle2,
  CheckSquare,
  FileText,
  HelpCircle,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { MOTION_TOKENS, prefersReducedMotion } from '../../lib/motion';
import type { AnalysisResult, BriefSection, DeliverableItem } from '../../types';
import { AnimatedCheck } from '../MotionPrimitives';
import { RollingNumber } from '../ui';

interface RequestToBriefSequenceProps {
  analysis: AnalysisResult;
  deliverablesCount: number;
  sectionsCount: number;
  questionsCount: number;
  deliverables?: DeliverableItem[];
  sections?: BriefSection[];
  justAnalyzed?: boolean;
  onNavigateStep?: (step: 1 | 2 | 3 | 4) => void;
}

/**
 * Signature 7-Stage Document Assembly Sequence:
 * Visually communicates how a vague user request transforms into an editable project brief:
 * 1. Original Request -> 2. AI Analysis -> 3. Confirmed Requirements -> 4. Missing Info
 * -> 5. Deliverables Checklist -> 6. Final Brief Assembly -> 7. Completion.
 * Synchronized strictly to actual generated AnalysisResult state (never fabricated).
 */
export function RequestToBriefSequence({
  analysis,
  deliverablesCount,
  sectionsCount,
  questionsCount,
  deliverables,
  sections,
  justAnalyzed = false,
  onNavigateStep,
}: RequestToBriefSequenceProps) {
  const gradId = useId().replace(/:/g, '');
  const [revealedStage, setRevealedStage] = useState<number>(() =>
    justAnalyzed && !prefersReducedMotion() ? 1 : 7,
  );
  const [inspectedStage, setInspectedStage] = useState<number | null>(null);

  useEffect(() => {
    if (!justAnalyzed || prefersReducedMotion()) {
      setRevealedStage(7);
      return;
    }
    setRevealedStage(1);
    const intervalMs = Math.max(120, Math.round(MOTION_TOKENS.documentAssemblyMs / 6));
    const timers = [2, 3, 4, 5, 6, 7].map((stage, idx) =>
      window.setTimeout(() => {
        setRevealedStage(stage);
      }, (idx + 1) * intervalMs),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [justAnalyzed, analysis.originalRequest, analysis.clarityScore]);

  const wordCount = analysis.originalRequest.trim()
    ? analysis.originalRequest.trim().split(/\s+/).length
    : 0;
  const openCount = analysis.unclear.length + analysis.missing.length;
  const completedDeliverables = deliverables
    ? deliverables.filter((d) => d.checked).length
    : analysis.deliverables.filter((d) => d.checked).length;

  const activeItems = useMemo(() => {
    const briefSections = sections && sections.length ? sections : analysis.briefSections;
    const deliverableList = deliverables && deliverables.length ? deliverables : analysis.deliverables;
    return { briefSections, deliverableList };
  }, [sections, deliverables, analysis.briefSections, analysis.deliverables]);

  const activeViewStage = inspectedStage ?? revealedStage;

  const stages: Array<{
    id: number;
    label: string;
    metric: string;
    numeric?: number;
    suffix?: string;
    detail: string;
    stepTarget: 1 | 2 | 3 | 4;
    tone?: 'ok' | 'warn' | 'accent';
    icon: typeof MessageSquareText;
  }> = [
    {
      id: 1,
      label: 'Original Request',
      metric: `${wordCount} words`,
      numeric: wordCount,
      suffix: ' words',
      detail: 'Source text highlighted',
      stepTarget: 1,
      icon: MessageSquareText,
    },
    {
      id: 2,
      label: 'AI Analysis',
      metric: `${analysis.clarityScore}%`,
      numeric: analysis.clarityScore,
      suffix: '% clarity',
      detail: `${analysis.vagueWords.length} vague cues flagged`,
      stepTarget: 2,
      tone: 'accent',
      icon: Sparkles,
    },
    {
      id: 3,
      label: 'Confirmed',
      metric: `${analysis.confirmed.length}`,
      numeric: analysis.confirmed.length,
      suffix: ' verified',
      detail: 'Quote-pinned facts',
      stepTarget: 2,
      tone: 'ok',
      icon: CheckCircle2,
    },
    {
      id: 4,
      label: 'Missing Info',
      metric: `${openCount} gaps`,
      numeric: questionsCount,
      suffix: ' questions',
      detail: `${openCount} open decisions`,
      stepTarget: 4,
      tone: 'warn',
      icon: HelpCircle,
    },
    {
      id: 5,
      label: 'Deliverables',
      metric: `${deliverablesCount} items`,
      numeric: deliverablesCount,
      suffix: ' items',
      detail: `${completedDeliverables} completed`,
      stepTarget: 3,
      icon: CheckSquare,
    },
    {
      id: 6,
      label: 'Brief Assembled',
      metric: `${sectionsCount} sections`,
      numeric: sectionsCount,
      suffix: ' sections',
      detail: 'Structured scope document',
      stepTarget: 3,
      tone: 'accent',
      icon: FileText,
    },
    {
      id: 7,
      label: 'Brief Ready',
      metric: 'Complete',
      detail: 'Ready to edit & export',
      stepTarget: 3,
      tone: 'ok',
      icon: Check,
    },
  ];

  return (
    <section
      aria-label="Request to brief transformation pipeline"
      className="interactive-card border-beam rounded-2xl border border-[color:var(--alpha-border)] bg-surface p-3.5 sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-lg border border-line bg-accent-tint text-accent-strong"
            aria-hidden="true"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Request-to-Brief Transformation
          </span>
        </div>
        <div className="flex items-center gap-2">
          {revealedStage < 7 && (
            <button
              type="button"
              onClick={() => setRevealedStage(7)}
              className="text-[11px] font-medium text-muted hover:text-ink"
            >
              Reveal all
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateStep?.(3)}
            className="inline-flex items-center gap-1 rounded-full border border-[color:var(--alpha-border-strong)] bg-surface2/80 px-2.5 py-0.5 text-[11px] font-medium text-accent-strong transition-colors hover:bg-accent-tint"
          >
            View final brief <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 7-Stage SVG-Path Connected Workflow */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-center">
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const reached = revealedStage >= stage.id;
          const isCurrent = activeViewStage === stage.id;
          const toneClasses =
            stage.tone === 'ok'
              ? 'border-[color:var(--ok-line)] bg-[color:var(--ok-bg)]'
              : stage.tone === 'warn'
                ? 'border-[color:var(--warn-line)] bg-[color:var(--warn-bg)]'
                : 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]';

          return (
            <div key={stage.id} className="contents">
              <button
                type="button"
                onClick={() => {
                  setRevealedStage(7);
                  setInspectedStage(stage.id);
                  if (stage.id >= 4 && stage.id !== 5) {
                    onNavigateStep?.(stage.stepTarget);
                  }
                }}
                onMouseEnter={() => revealedStage >= stage.id && setInspectedStage(stage.id)}
                style={{ '--stagger-index': index } as CSSProperties}
                className={`stagger-item spring-interactive press-card flex min-w-0 flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-all ${
                  isCurrent
                    ? `${toneClasses} shadow-[0_6px_18px_-10px_var(--accent)]`
                    : reached
                      ? 'border-line bg-surface2/75 hover:border-[color:var(--alpha-border-hover)]'
                      : 'border-line/60 bg-surface opacity-55'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-faint">
                    0{stage.id}
                  </span>
                  {stage.id === 7 && reached ? (
                    <AnimatedCheck className="h-3.5 w-3.5 text-[color:var(--ok-ink)]" />
                  ) : (
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        stage.tone === 'ok' && reached
                          ? 'text-[color:var(--ok-ink)]'
                          : stage.tone === 'warn' && reached
                            ? 'text-[color:var(--warn-ink)]'
                            : reached
                              ? 'text-accent-strong'
                              : 'text-faint'
                      }`}
                    />
                  )}
                </div>
                <p className="mt-1 truncate text-[11.5px] font-semibold text-ink">{stage.label}</p>
                <p
                  className={`mt-0.5 text-[10.5px] font-medium ${
                    stage.tone === 'ok'
                      ? 'text-[color:var(--ok-ink)]'
                      : stage.tone === 'warn'
                        ? 'text-[color:var(--warn-ink)]'
                        : 'text-accent-strong'
                  }`}
                >
                  {stage.numeric !== undefined ? (
                    <RollingNumber value={stage.numeric} suffix={stage.suffix} durationMs={320} />
                  ) : (
                    stage.metric
                  )}
                </p>
                <p className="truncate text-[9.5px] text-muted">{stage.detail}</p>
              </button>

              {index < stages.length - 1 && (
                <div className="hidden items-center justify-center lg:flex" aria-hidden="true">
                  <svg width="16" height="14" viewBox="0 0 16 14" fill="none" className="overflow-visible">
                    <defs>
                      <linearGradient id={`${gradId}-${index}`} x1="0" y1="7" x2="16" y2="7" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="var(--brand)" />
                        <stop offset="100%" stopColor="var(--accent-strong)" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1="7"
                      x2="16"
                      y2="7"
                      stroke="var(--alpha-border)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1="0"
                      y1="7"
                      x2="16"
                      y2="7"
                      stroke={`url(#${gradId}-${index})`}
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      data-active={revealedStage > stage.id ? 'true' : 'false'}
                      className="svg-path-connector"
                    />
                    <circle
                      cx="14"
                      cy="7"
                      r="1.8"
                      fill={revealedStage > stage.id ? 'var(--accent-strong)' : 'var(--line-strong)'}
                      className="transition-colors duration-200"
                    />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Progressive Document Assembly Spotlight (reflecting active stage from real data) */}
      <div className="mt-3 rounded-xl border border-[color:var(--alpha-border)] bg-surface2/55 px-3.5 py-2.5">
        {activeViewStage === 1 && (
          <div className="fade-in flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink">Stage 01 · Original client message captured verbatim</span>
            <span className="max-w-xl truncate font-mono text-[11px] text-muted">
              “{analysis.originalRequest}”
            </span>
          </div>
        )}
        {activeViewStage === 2 && (
          <div className="fade-in flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink">
              Stage 02 · Clarity score {analysis.clarityScore}% across {wordCount} source words
            </span>
            <span className="text-[11px] text-muted">
              {analysis.confirmed.length} confirmed · {analysis.unclear.length} unclear · {analysis.missing.length} missing
            </span>
          </div>
        )}
        {activeViewStage === 3 && (
          <div className="fade-in flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-[color:var(--ok-ink)]">Stage 03 · Verified facts:</span>
            {analysis.confirmed.slice(0, 3).map((c) => (
              <span key={c.id} className="chip chip-ok !py-0.5 !text-[10px]">
                ✓ {c.title}
              </span>
            ))}
          </div>
        )}
        {activeViewStage === 4 && (
          <div className="fade-in flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-[color:var(--warn-ink)]">Stage 04 · Needs client answer:</span>
            {analysis.missing.slice(0, 2).map((m) => (
              <span key={m.id} className="chip chip-warn !py-0.5 !text-[10px]">
                {m.topic}
              </span>
            ))}
            {analysis.unclear.slice(0, 2).map((u) => (
              <span key={u.id} className="chip chip-warn !py-0.5 !text-[10px]">
                “{u.phrase}”
              </span>
            ))}
          </div>
        )}
        {activeViewStage === 5 && (
          <div className="fade-in flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-ink">
              Stage 05 · Deliverables checklist ({completedDeliverables}/{deliverablesCount} done):
            </span>
            {activeItems.deliverableList.slice(0, 3).map((d) => (
              <span key={d.id} className="chip !py-0.5 !text-[10px]">
                {d.checked ? '☑' : '☐'} {d.name}
              </span>
            ))}
          </div>
        )}
        {(activeViewStage === 6 || activeViewStage === 7) && (
          <div className="fade-in flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <AnimatedCheck className="h-3.5 w-3.5 text-[color:var(--ok-ink)]" />
              Stage {activeViewStage === 6 ? '06' : '07'} · Structured brief assembled ({sectionsCount} sections,{' '}
              {deliverablesCount} deliverables)
            </span>
            <button
              type="button"
              onClick={() => onNavigateStep?.(3)}
              className="text-[11px] font-medium text-accent-strong hover:underline"
            >
              Open editable brief →
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
