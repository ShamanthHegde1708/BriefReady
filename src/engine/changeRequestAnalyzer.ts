import type {
  AnalysisResult,
  ChangeRequestReport,
  DeliverableItem,
  DetectedChangeItem,
} from '../types';
import { analyzeClientRequest } from './analyzer';
import { findExactSpan } from './classifier';
import { detectRequirementDependencies } from './dependencyDetector';
import { applyClientReply, type ReplyApplicationResult } from './replyProcessor';

const REMOVAL_PATTERNS: { pattern: RegExp; label: (quote: string) => string }[] = [
  {
    pattern: /\b(?:remove|drop|cut|skip|exclude|cancel|no\s+longer\s+need)\s+(?:the\s+)?([^.!?\n,;]{3,50})/i,
    label: (q) => `Scope removal: ${q}`,
  },
];

const TIMELINE_SHIFT_PATTERNS: RegExp[] = [
  /\b(?:move|pull|bring|push|shift)\s+(?:the\s+)?(?:deadline|launch|delivery)\s+[^.!?\n]{2,50}/i,
  /\b(?:\d+\s+(?:days?|weeks?)\s+(?:earlier|sooner|later)|launch\s+(?:earlier|sooner|next\s+week|this\s+friday|tomorrow))\b/i,
  /\b(?:by|before|on)\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}\b/i,
];

const BUDGET_TENSION_PATTERN =
  /\b(?:same\s+budget|without\s+(?:extra|additional)\s+(?:cost|charge|budget)|no\s+extra\s+(?:cost|charge)|within\s+the\s+original\s+budget|lower\s+(?:the\s+)?budget|cut\s+(?:the\s+)?budget)\b/i;

const REPLACEMENT_PATTERN =
  /\b(?:instead\s+of|switch\s+from|replace\s+.{2,30}\s+with)\s+([^.!?\n]{3,60})/i;

/**
 * Compares a follow-up change message against the current agreed baseline brief
 * and classifies additions, modifications, timeline shifts, removals, and new dependencies.
 */
export function analyzeChangeRequest(
  baseline: AnalysisResult,
  rawChangeRequest: string,
): ChangeRequestReport {
  const changeText = rawChangeRequest.trim();
  const createdAt = new Date().toISOString();
  const id = `chg-${Date.now()}`;

  if (!changeText) {
    return {
      id,
      createdAt,
      rawChangeRequest,
      items: [],
      newDependencies: [],
      scopeDelta: 'clarified',
      timelineRisk: 'low',
      budgetRisk: 'low',
      summary: 'Paste the client change request to analyze scope, timeline, and dependency impact.',
      recommendedQuestions: [],
    };
  }

  const parsed = analyzeClientRequest(changeText);
  const baselineConfirmedMap = new Map(
    baseline.confirmed.map((c) => [c.title.toLowerCase(), c]),
  );
  const baselineTitles = baseline.confirmed.map((c) => c.title.toLowerCase());

  const items: DetectedChangeItem[] = [];
  const seenKeys = new Set<string>();
  const pushItem = (item: Omit<DetectedChangeItem, 'id'>) => {
    const key = `${item.classification}:${item.title.toLowerCase()}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push({ ...item, id: `chg-item-${items.length + 1}` });
  };

  // 1. Detect explicit scope removals / cuts
  for (const rule of REMOVAL_PATTERNS) {
    const span = findExactSpan(changeText, rule.pattern);
    if (!span) continue;
    const targetLower = span.quote.toLowerCase();
    const matchedExisting = baseline.confirmed.find(
      (c) =>
        targetLower.includes(c.title.toLowerCase()) ||
        c.quote.toLowerCase().split(/\s+/).some((w) => w.length > 4 && targetLower.includes(w)),
    );
    pushItem({
      title: rule.label(span.quote),
      classification: 'removal',
      quote: span.quote,
      conflictsWith: matchedExisting?.title,
      impactLevel: 'medium',
    });
  }

  // 2. Detect explicit replacements / modifications ("instead of X, use Y")
  const replacementSpan = findExactSpan(changeText, REPLACEMENT_PATTERN);
  if (replacementSpan) {
    pushItem({
      title: `Scope modification: ${replacementSpan.quote}`,
      classification: 'modification',
      quote: replacementSpan.quote,
      impactLevel: 'high',
    });
  }

  // 3. Detect timeline shifts & compression
  let hasTimelineCompression = false;
  for (const pattern of TIMELINE_SHIFT_PATTERNS) {
    const span = findExactSpan(changeText, pattern);
    if (!span) continue;
    const isEarlier = /\bearlier\b|\bsooner\b|\bnext\s+week\b|\btomorrow\b|\bthis\s+friday\b/i.test(
      span.quote,
    );
    if (isEarlier) hasTimelineCompression = true;
    const existingDeadline = baseline.confirmed.find((c) => c.category === 'Deadline');
    pushItem({
      title: isEarlier ? `Accelerated timeline: ${span.quote}` : `Timeline shift: ${span.quote}`,
      classification: 'timeline_shift',
      quote: span.quote,
      conflictsWith: existingDeadline ? `${existingDeadline.title} (${existingDeadline.quote})` : undefined,
      impactLevel: isEarlier || Boolean(existingDeadline) ? 'high' : 'medium',
    });
    break;
  }

  // 4. Detect budget constraints or "same budget" pressure
  const budgetSpan = findExactSpan(changeText, BUDGET_TENSION_PATTERN);
  if (budgetSpan) {
    const existingBudget = baseline.confirmed.find((c) => c.category === 'Budget');
    pushItem({
      title: `Commercial constraint: ${budgetSpan.quote}`,
      classification: 'modification',
      quote: budgetSpan.quote,
      conflictsWith: existingBudget ? `${existingBudget.title} (${existingBudget.quote})` : undefined,
      impactLevel: 'high',
    });
  }

  // 5. Compare extracted requirements from the change message against the baseline
  for (const req of parsed.confirmed) {
    const lower = req.title.toLowerCase();
    if (baselineConfirmedMap.has(lower)) {
      pushItem({
        title: `Updated requirement: ${req.title}`,
        classification: 'clarification',
        quote: req.quote,
        conflictsWith: baselineConfirmedMap.get(lower)?.quote,
        impactLevel: 'low',
      });
    } else if (req.category === 'Deadline') {
      const existingDeadline = baseline.confirmed.find((c) => c.category === 'Deadline');
      pushItem({
        title: req.title,
        classification: existingDeadline ? 'timeline_shift' : 'clarification',
        quote: req.quote,
        conflictsWith: existingDeadline?.quote,
        impactLevel: existingDeadline ? 'high' : 'medium',
      });
    } else {
      const overlapsPartial = baselineTitles.find(
        (existing) => existing.includes(lower) || lower.includes(existing),
      );
      pushItem({
        title: req.title,
        classification: overlapsPartial ? 'modification' : 'new_scope',
        quote: req.quote,
        conflictsWith: overlapsPartial,
        impactLevel: req.category === 'Features' || req.category === 'Pages' ? 'high' : 'medium',
      });
    }
  }

  // Fallback for short change messages mentioning features outside CONFIRMED_RULES
  if (items.length === 0) {
    const fallbackMatch = changeText.match(
      /\b(?:multi-?currency|multi-?language|dark\s+mode|seo|analytics|crm|chatbot|ai\s+\w+|mobile\s+app|subscriptions?|notifications?|reviews?)\b/i,
    );
    if (fallbackMatch) {
      pushItem({
        title: `New request: ${fallbackMatch[0]}`,
        classification: 'new_scope',
        quote: changeText.slice(0, 140),
        impactLevel: 'high',
      });
    } else {
      pushItem({
        title: 'General change note',
        classification: 'clarification',
        quote: changeText.slice(0, 140),
        impactLevel: 'low',
      });
    }
  }

  // 6. Detect NEW dependencies introduced by the change request
  const baselineDeps =
    baseline.dependencies ??
    detectRequirementDependencies(
      baseline.confirmed,
      baseline.unclear,
      baseline.missing,
      baseline.originalRequest,
    );
  const existingDepKeys = new Set(
    baselineDeps.map((d) => `${d.sourceRequirement.toLowerCase()}::${d.dependsOn.toLowerCase()}`),
  );
  const mergedConfirmed = [...baseline.confirmed, ...parsed.confirmed];
  const combinedDeps = detectRequirementDependencies(
    mergedConfirmed,
    [...baseline.unclear, ...parsed.unclear],
    baseline.missing,
    `${baseline.originalRequest}\n${changeText}`,
  );
  const newDependencies = combinedDeps.filter(
    (d) => !existingDepKeys.has(`${d.sourceRequirement.toLowerCase()}::${d.dependsOn.toLowerCase()}`),
  );

  // Attach dependency impact hints to matching change items
  for (const item of items) {
    const dep = newDependencies.find(
      (d) =>
        item.title.toLowerCase().includes(d.sourceRequirement.toLowerCase()) ||
        d.sourceRequirement.toLowerCase().includes(item.title.toLowerCase()),
    );
    if (dep) {
      item.dependencyImpact = `Requires: ${dep.dependsOn}`;
    }
  }

  // 7. Compute scope delta and risk levels
  const newScopeCount = items.filter((i) => i.classification === 'new_scope').length;
  const removalCount = items.filter((i) => i.classification === 'removal').length;
  const modCount = items.filter(
    (i) => i.classification === 'modification' || i.classification === 'timeline_shift',
  ).length;

  const scopeDelta: ChangeRequestReport['scopeDelta'] =
    newScopeCount > 0 && removalCount > 0
      ? 'mixed'
      : newScopeCount > 0
        ? 'expanded'
        : removalCount > 0 && modCount === 0
          ? 'compressed'
          : modCount > 0
            ? 'mixed'
            : 'clarified';

  const timelineRisk: ChangeRequestReport['timelineRisk'] =
    hasTimelineCompression || (newScopeCount > 0 && items.some((i) => i.classification === 'timeline_shift'))
      ? 'high'
      : newScopeCount >= 2 || modCount > 0 || newDependencies.some((d) => d.status !== 'satisfied')
        ? 'medium'
        : 'low';

  const budgetRisk: ChangeRequestReport['budgetRisk'] =
    Boolean(budgetSpan) && newScopeCount > 0
      ? 'high'
      : newScopeCount > 0 || modCount > 0
        ? 'medium'
        : 'low';

  // 8. Recommended questions before agreeing to the change
  const recommendedQuestions: string[] = [];
  const pushQ = (q?: string) => {
    if (!q || recommendedQuestions.includes(q)) return;
    recommendedQuestions.push(q);
  };

  if (newScopeCount > 0) {
    pushQ(
      `Should the newly requested items (${items
        .filter((i) => i.classification === 'new_scope')
        .map((i) => i.title)
        .join(', ')}) be included in phase 1 with an updated estimate, or scheduled for phase 2?`,
    );
  }
  if (hasTimelineCompression || timelineRisk === 'high') {
    pushQ(
      'With this change in timeline/scope, which deliverables should remain must-haves for the initial launch date?',
    );
  }
  if (budgetSpan) {
    pushQ(
      'To keep within the current budget, which existing items should we swap out or defer to phase 2?',
    );
  }
  for (const dep of newDependencies) {
    if (dep.status !== 'satisfied') pushQ(dep.suggestedQuestion);
  }
  for (const vw of parsed.vagueWords) {
    pushQ(vw.suggestedQuestion);
  }

  const summaryParts: string[] = [];
  if (newScopeCount > 0) summaryParts.push(`${newScopeCount} new scope item${newScopeCount === 1 ? '' : 's'}`);
  if (modCount > 0) summaryParts.push(`${modCount} modification/timeline change${modCount === 1 ? '' : 's'}`);
  if (removalCount > 0) summaryParts.push(`${removalCount} removal${removalCount === 1 ? '' : 's'}`);
  if (newDependencies.length > 0) {
    summaryParts.push(`${newDependencies.length} new dependenc${newDependencies.length === 1 ? 'y' : 'ies'}`);
  }

  const summary =
    summaryParts.length > 0
      ? `Detected ${summaryParts.join(', ')} (${timelineRisk} timeline risk, ${budgetRisk} budget risk).`
      : 'No major scope expansion detected; mostly clarifications.';

  return {
    id,
    createdAt,
    rawChangeRequest,
    items,
    newDependencies,
    scopeDelta,
    timelineRisk,
    budgetRisk,
    summary,
    recommendedQuestions: recommendedQuestions.slice(0, 6),
  };
}

/**
 * Merges a verified change request into the active project brief and deliverables
 * by delegating to the grounded reply/update pipeline.
 */
export function mergeChangeRequestIntoBrief(
  baseline: AnalysisResult,
  changeText: string,
  deliverables: DeliverableItem[],
  pendingDeliverables: DeliverableItem[],
): ReplyApplicationResult {
  const result = applyClientReply(baseline, changeText, deliverables, pendingDeliverables);
  const updatedDependencies = detectRequirementDependencies(
    result.analysis.confirmed,
    result.analysis.unclear,
    result.analysis.missing,
    result.analysis.originalRequest,
  );
  return {
    ...result,
    analysis: {
      ...result.analysis,
      dependencies: updatedDependencies,
    },
  };
}
