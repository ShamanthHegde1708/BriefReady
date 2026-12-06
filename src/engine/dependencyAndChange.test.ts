import { describe, expect, it } from 'vitest';
import { analyzeClientRequest } from './analyzer';
import { analyzeChangeRequest, mergeChangeRequestIntoBrief } from './changeRequestAnalyzer';
import { detectRequirementDependencies } from './dependencyDetector';
import { DEFAULT_SAMPLE_REQUEST } from './sampleData';

describe('Requirement dependency detector', () => {
  it('detects blocking dependencies from e-commerce and checkout requirements', () => {
    const analysis = analyzeClientRequest(DEFAULT_SAMPLE_REQUEST);
    const deps = analysis.dependencies ?? detectRequirementDependencies(analysis.confirmed, analysis.unclear, analysis.missing, DEFAULT_SAMPLE_REQUEST);

    expect(deps.length).toBeGreaterThanOrEqual(2);
    const paymentDep = deps.find((d) => d.dependsOn.toLowerCase().includes('payment gateway'));
    expect(paymentDep).toBeTruthy();
    expect(paymentDep?.status).toBe('unclear');
    expect(paymentDep?.severity).toBe('blocking');

    const assetsDep = deps.find((d) => d.dependsOn.toLowerCase().includes('product copy'));
    expect(assetsDep).toBeTruthy();
    expect(assetsDep?.status).toBe('missing');
  });

  it('marks payment dependency satisfied when Stripe and hosting details are provided', () => {
    const request =
      'I need an e-commerce website with product pages, shopping cart, Stripe payments, hosted on Vercel, and our team will provide all product photos and descriptions.';
    const analysis = analyzeClientRequest(request);
    const paymentDep = analysis.dependencies?.find((d) =>
      d.dependsOn.toLowerCase().includes('payment gateway'),
    );
    expect(paymentDep?.status).toBe('satisfied');
  });
});

describe('Change request analyzer', () => {
  it('detects new scope, timeline compression, budget tension, and new dependencies', () => {
    const baseline = analyzeClientRequest(
      'I need a website for my consulting studio with a home page, about page, and contact page. Budget is $4,000, launch by May 15.',
    );
    const report = analyzeChangeRequest(
      baseline,
      'Can we also add a client portal with user login, multi-language support, and pull the launch 2 weeks earlier within the same budget?',
    );

    expect(report.scopeDelta).toBe('expanded');
    expect(report.timelineRisk).toBe('high');
    expect(report.budgetRisk).toBe('high');
    expect(report.items.some((item) => item.classification === 'new_scope')).toBe(true);
    expect(report.items.some((item) => item.classification === 'timeline_shift')).toBe(true);
    expect(report.newDependencies.some((d) => d.dependsOn.toLowerCase().includes('password reset'))).toBe(true);
    expect(report.recommendedQuestions.length).toBeGreaterThan(0);
  });

  it('merges a change request into brief deliverables and dependencies cleanly', () => {
    const baseline = analyzeClientRequest(DEFAULT_SAMPLE_REQUEST);
    const merged = mergeChangeRequestIntoBrief(
      baseline,
      'Please also add a blog and Stripe checkout. Target launch by June 10 with $5,000 budget.',
      baseline.deliverables,
      baseline.pendingDeliverables,
    );

    expect(merged.addedConfirmed.some((c) => /stripe/i.test(c.title))).toBe(true);
    const paymentDep = merged.analysis.dependencies?.find((d) =>
      d.dependsOn.toLowerCase().includes('payment gateway'),
    );
    expect(paymentDep?.status).toBe('satisfied');
  });
});
