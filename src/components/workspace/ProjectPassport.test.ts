import { describe, expect, it } from 'vitest';
import type { AnalysisResult, RequirementDependency } from '../../types';
import { computePassportMetrics } from './ProjectPassport';

function makeAnalysis(confirmed: number, unclear: number, missing: number): AnalysisResult {
  return {
    id: 'analysis-test',
    createdAt: '2026-12-09T00:00:00.000Z',
    originalRequest: 'Sample project request',
    isInsufficient: false,
    clarityScore: 67,
    vagueWords: [],
    confirmed: Array.from({ length: confirmed }, (_, i) => ({
      id: `c-${i}`,
      title: `Confirmed ${i + 1}`,
      category: 'Features',
      quote: `Quote ${i + 1}`,
      startIndex: 0,
      endIndex: 5,
    })),
    unclear: Array.from({ length: unclear }, (_, i) => ({
      id: `u-${i}`,
      phrase: `Unclear ${i + 1}`,
      whyUnclear: 'Needs clarity',
      clarificationNeeded: 'Please clarify?',
      startIndex: -1,
      endIndex: -1,
    })),
    missing: Array.from({ length: missing }, (_, i) => ({
      id: `m-${i}`,
      topic: `Missing item ${i + 1}`,
      category: 'Scope',
      description: 'Not specified',
      impact: 'Blocks build',
    })),
    questions: [],
    briefSections: [],
    deliverables: [],
    pendingDeliverables: [],
  };
}

describe('computePassportMetrics', () => {
  it('computes 67% readiness and Pending clarification for 8 confirmed and 4 unresolved items', () => {
    const analysis = makeAnalysis(8, 2, 2);
    const deps: RequirementDependency[] = [
      {
        id: 'd1',
        sourceRequirement: 'Shopping cart',
        dependsOn: 'Payment gateway keys',
        status: 'missing',
        severity: 'blocking',
        reason: 'Required for checkout',
      },
      {
        id: 'd2',
        sourceRequirement: 'Product pages',
        dependsOn: 'Product catalog copy',
        status: 'satisfied',
        severity: 'recommended',
        reason: 'Provided',
      },
    ];

    const metrics = computePassportMetrics(analysis, deps);
    expect(metrics.confirmed).toBe(8);
    expect(metrics.unresolved).toBe(4);
    expect(metrics.readiness).toBe(67);
    expect(metrics.statusLabel).toBe('Pending clarification');
    expect(metrics.metDeps).toBe(1);
    expect(metrics.unmetDeps).toBe(1);
    expect(metrics.missingLabels).toContain('Payment gateway keys');
  });

  it('reports Ready for kickoff when all items and dependencies are clarified', () => {
    const analysis = makeAnalysis(5, 0, 0);
    const metrics = computePassportMetrics(analysis, []);
    expect(metrics.readiness).toBe(100);
    expect(metrics.statusLabel).toBe('Ready for kickoff');
    expect(metrics.missingLabels).toEqual([]);
  });
});
