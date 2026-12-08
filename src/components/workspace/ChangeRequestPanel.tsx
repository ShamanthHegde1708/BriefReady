import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  GitBranch,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { analyzeChangeRequest } from '../../engine/changeRequestAnalyzer';
import { useToast } from '../../lib/toast';
import type { AnalysisResult, ChangeClassification, ChangeRequestReport } from '../../types';
import { copyTextToClipboard } from '../../utils/clipboard';

interface ChangeRequestPanelProps {
  baseline: AnalysisResult;
  onMergeChangeRequest?: (changeText: string) => void;
}

const EXAMPLE_CHANGE =
  'Can we also add multi-language support (English and Spanish), a blog for our team, and pull the launch 2 weeks earlier within the same budget?';

const CLASSIFICATION_META: Record<ChangeClassification, { label: string; chip: string }> = {
  new_scope: { label: 'New scope', chip: 'chip-alert' },
  modification: { label: 'Modification', chip: 'chip-warn' },
  timeline_shift: { label: 'Timeline shift', chip: 'chip-warn' },
  removal: { label: 'Scope cut', chip: 'chip-accent' },
  clarification: { label: 'Clarification', chip: 'chip-ok' },
};

function riskBadge(level: 'high' | 'medium' | 'low') {
  if (level === 'high') return 'chip-alert';
  if (level === 'medium') return 'chip-warn';
  return 'chip-ok';
}

export function ChangeRequestPanel({ baseline, onMergeChangeRequest }: ChangeRequestPanelProps) {
  const { notify } = useToast();
  const [changeText, setChangeText] = useState('');
  const [report, setReport] = useState<ChangeRequestReport | null>(null);
  const [copied, setCopied] = useState(false);

  const runAnalysis = () => {
    if (!changeText.trim()) return;
    setReport(analyzeChangeRequest(baseline, changeText));
  };

  const copySummary = async () => {
    if (!report) return;
    const lines = [
      `Change Request Analysis — ${report.summary}`,
      `Scope delta: ${report.scopeDelta} | Timeline risk: ${report.timelineRisk} | Budget risk: ${report.budgetRisk}`,
      '',
      'Detected Changes:',
      ...report.items.map(
        (i) => `- [${CLASSIFICATION_META[i.classification].label}] ${i.title} — "${i.quote}"`,
      ),
      ...(report.newDependencies.length > 0
        ? [
            '',
            'New Dependencies:',
            ...report.newDependencies.map((d) => `- ${d.sourceRequirement} -> ${d.dependsOn} (${d.status})`),
          ]
        : []),
      ...(report.recommendedQuestions.length > 0
        ? [
            '',
            'Questions to confirm before agreeing:',
            ...report.recommendedQuestions.map((q, idx) => `${idx + 1}. ${q}`),
          ]
        : []),
    ].join('\n');

    if (await copyTextToClipboard(lines)) {
      setCopied(true);
      notify('Change impact summary copied.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-accent-strong" />
            <h3 className="text-sm font-medium text-ink">Change request analyzer</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setChangeText(EXAMPLE_CHANGE);
              setReport(analyzeChangeRequest(baseline, EXAMPLE_CHANGE));
            }}
            className="rounded-full border border-line px-2.5 py-1 text-[10px] font-medium text-accent-strong transition-colors hover:border-[color:var(--accent-line)] hover:bg-accent-tint"
          >
            Example change
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Paste a follow-up request or scope change from the client. BriefReady compares it against the{' '}
          {baseline.confirmed.length} confirmed requirements to flag scope expansion, timeline pressure, and new
          dependencies.
        </p>

        <textarea
          value={changeText}
          onChange={(e) => setChangeText(e.target.value)}
          rows={6}
          aria-label="Client change request"
          placeholder="Example: Could we also add multi-language support, a blog section, and still launch 2 weeks earlier within the same budget?"
          className="textarea font-doc mt-3 text-xs"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={runAnalysis}
            disabled={!changeText.trim()}
            className="btn btn-primary btn-sm"
          >
            <Sparkles className="h-3.5 w-3.5" /> Analyze change impact
          </button>
          {report && onMergeChangeRequest && (
            <button
              type="button"
              onClick={() => onMergeChangeRequest(changeText)}
              className="btn btn-secondary btn-sm"
            >
              <Check className="h-3.5 w-3.5 text-ok" /> Merge into brief
            </button>
          )}
        </div>
      </section>

      <section className="interactive-card reveal reveal-2 rounded-[22px] border border-line bg-surface p-5 lg:col-span-7">
        {!report ? (
          <div className="flex h-full min-h-[16rem] flex-col items-center justify-center text-center">
            <GitCompare className="h-6 w-6 text-faint" />
            <p className="mt-3 text-sm font-medium text-ink">Ready to evaluate a change request</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
              Compare incoming client asks against your baseline brief before committing to dates or budget.
            </p>
          </div>
        ) : (
          <div className="fade-in space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="text-sm font-medium text-ink">{report.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip chip-accent !py-0.5 !text-[10px] uppercase tracking-wide">
                    Scope: {report.scopeDelta}
                  </span>
                  <span className={`chip ${riskBadge(report.timelineRisk)} !py-0.5 !text-[10px] uppercase tracking-wide`}>
                    Timeline risk: {report.timelineRisk}
                  </span>
                  <span className={`chip ${riskBadge(report.budgetRisk)} !py-0.5 !text-[10px] uppercase tracking-wide`}>
                    Budget risk: {report.budgetRisk}
                  </span>
                </div>
              </div>
              <button type="button" onClick={copySummary} className="btn btn-secondary btn-sm">
                {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy impact'}
              </button>
            </div>

            <div className="space-y-2">
              {report.items.map((item) => {
                const meta = CLASSIFICATION_META[item.classification];
                return (
                  <div key={item.id} className="rounded-xl border border-line bg-surface2/55 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`chip ${meta.chip} !py-0.5 !text-[10px] uppercase tracking-wide`}>
                        {meta.label}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-faint">
                        {item.impactLevel} impact
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-ink">{item.title}</p>
                    <p className="font-doc mt-1 text-[11px] italic text-muted">“{item.quote}”</p>
                    {item.conflictsWith && (
                      <p className="mt-1 text-[10px] text-[color:var(--warn-ink)]">
                        Affects baseline: {item.conflictsWith}
                      </p>
                    )}
                    {item.dependencyImpact && (
                      <p className="mt-1 text-[10px] text-accent-strong">{item.dependencyImpact}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {report.newDependencies.length > 0 && (
              <div className="rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-accent-strong">
                  <GitBranch className="h-3.5 w-3.5" /> New dependencies introduced ({report.newDependencies.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {report.newDependencies.map((dep) => (
                    <li key={dep.id} className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink">
                      <span className="font-medium">{dep.sourceRequirement}</span>
                      <ArrowRight className="h-3 w-3 text-accent-strong" />
                      <span>{dep.dependsOn}</span>
                      <span className="chip chip-warn ml-auto !py-0 !text-[9px] uppercase">{dep.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {report.recommendedQuestions.length > 0 && (
              <div className="rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-[color:var(--warn-ink)]">
                  <AlertTriangle className="h-3.5 w-3.5" /> Ask before approving this change
                </p>
                <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-[color:var(--warn-ink)]">
                  {report.recommendedQuestions.map((q) => (
                    <li key={q}>• {q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
