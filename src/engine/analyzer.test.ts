import { describe, expect, it } from 'vitest';
import { analyzeClientRequest } from './analyzer';
import { DEFAULT_SAMPLE_REQUEST } from './sampleData';
import { formatClientClarificationMessage } from './questionGenerator';

describe('BriefReady Analysis Engine', () => {
  it('accurately analyzes the default e-commerce sample with exact quote traceability', () => {
    const result = analyzeClientRequest(DEFAULT_SAMPLE_REQUEST);

    expect(result.isInsufficient).toBe(false);

    // Every confirmed requirement must match an exact substring in originalRequest
    for (const item of result.confirmed) {
      expect(
        result.originalRequest.slice(item.startIndex, item.endIndex)
      ).toBe(item.quote);
    }

    const confirmedTitles = result.confirmed.map((c) => c.title.toLowerCase());
    expect(confirmedTitles).toContain('e-commerce website');
    expect(confirmedTitles).toContain('product pages');
    expect(confirmedTitles).toContain('shopping cart');
    expect(confirmedTitles).toContain('payment integration');
    expect(confirmedTitles).toContain('mobile-friendly experience');
    expect(confirmedTitles).toContain('logo will be shared later by client');
    expect(confirmedTitles.some((t) => t.includes('clothing brand'))).toBe(true);

    // Unclear phrases
    const unclearPhrases = result.unclear.map((u) => u.phrase.toLowerCase());
    expect(unclearPhrases).toContain('modern');
    expect(unclearPhrases).toContain('nice design');
    expect(unclearPhrases).toContain('asap');
    expect(unclearPhrases).toContain('payment integration');

    // Missing decisions
    const missingTopics = result.missing.map((m) => m.topic.toLowerCase());
    expect(missingTopics.some((t) => t.includes('catalogue size'))).toBe(true);
    expect(missingTopics.some((t) => t.includes('product descriptions'))).toBe(true);
    expect(missingTopics).toContain('budget');
    expect(missingTopics.some((t) => t.includes('hosting'))).toBe(true);
    expect(missingTopics.some((t) => t.includes('revision'))).toBe(true);
    expect(missingTopics.some((t) => t.includes('acceptance criteria'))).toBe(true);

    // Deliverables only include explicit deliverables (not logo/clothing brand)
    const deliverableNames = result.deliverables.map((d) => d.name.toLowerCase());
    expect(deliverableNames).toContain('e-commerce website');
    expect(deliverableNames).toContain('product pages');
    expect(deliverableNames).toContain('shopping cart');
    expect(deliverableNames).toContain('payment integration');
    expect(deliverableNames).toContain('mobile-friendly experience');
    expect(deliverableNames.some((n) => n.includes('logo'))).toBe(false);

    // Brief sections keep unresolved fields as "To be confirmed"
    const timeline = result.briefSections.find((s) => s.key === 'timeline');
    expect(timeline?.items).toEqual(['To be confirmed']);

    const acceptance = result.briefSections.find(
      (s) => s.key === 'acceptanceCriteria'
    );
    expect(acceptance?.items).toEqual(['To be confirmed']);

    // Questions generated and formatted cleanly
    expect(result.questions.length).toBeGreaterThan(5);
    const message = formatClientClarificationMessage(result.questions);
    expect(message).toContain('Essential Before Starting:');
  });

  it('flags insufficient inputs without inventing requirements', () => {
    const emptyRes = analyzeClientRequest('   ');
    expect(emptyRes.isInsufficient).toBe(true);
    expect(emptyRes.confirmed).toHaveLength(0);

    const shortRes = analyzeClientRequest('Need site');
    expect(shortRes.isInsufficient).toBe(true);
    expect(shortRes.insufficientReason).toBeTruthy();
    expect(shortRes.confirmed).toHaveLength(0);
  });

  it('detects vague words and does not promote ASAP or modern to confirmed facts', () => {
    const result = analyzeClientRequest(
      'Build me a modern website quickly with some nice features. Make it affordable and easy to use.'
    );
    expect(result.isInsufficient).toBe(false);

    const vagueTerms = result.vagueWords.map((v) => v.matchedTerm.toLowerCase());
    expect(vagueTerms).toContain('modern');
    expect(vagueTerms).toContain('quickly');
    expect(vagueTerms).toContain('nice features');
    expect(vagueTerms).toContain('affordable');
    expect(vagueTerms).toContain('easy to use');

    const timeline = result.briefSections.find((s) => s.key === 'timeline');
    expect(timeline?.items).toEqual(['To be confirmed']);
  });
});
