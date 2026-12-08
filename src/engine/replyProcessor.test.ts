import { describe, expect, it } from 'vitest';
import { generateEmailDraft } from '../lib/emailDraft';
import { analyzeClientRequest } from './analyzer';
import { applyClientReply } from './replyProcessor';

describe('applyClientReply', () => {
  it('resolves matching unclear and missing items and adds confirmed facts from the reply', () => {
    const initial = analyzeClientRequest(
      'Hi, I need a modern e-commerce website for my clothing brand. It should have product pages, a shopping cart, and payment integration. Finish it ASAP. I will share the logo later.',
    );
    expect(initial.unclear.length).toBeGreaterThan(0);
    expect(initial.missing.length).toBeGreaterThan(0);

    const reply =
      'We need 12 product pages and will use Stripe for payments. Launch by March 15, budget is $5,000, we will provide all photos and copy, host on Vercel, with 2 revision rounds.';
    const updated = applyClientReply(initial, reply, initial.deliverables, initial.pendingDeliverables);

    expect(updated.resolvedUnclear.some((u) => /asap/i.test(u.phrase))).toBe(true);
    expect(updated.resolvedUnclear.some((u) => /payment/i.test(u.phrase))).toBe(true);
    expect(updated.resolvedMissing.some((m) => /budget/i.test(m.topic))).toBe(true);
    expect(updated.resolvedMissing.some((m) => /hosting/i.test(m.topic))).toBe(true);
    expect(updated.resolvedMissing.some((m) => /revision/i.test(m.topic))).toBe(true);
    expect(updated.resolvedMissing.some((m) => /content|descriptions|images/i.test(m.topic))).toBe(true);

    expect(updated.addedConfirmed.some((c) => c.category === 'Budget')).toBe(true);
    expect(updated.addedConfirmed.some((c) => c.category === 'Deadline')).toBe(true);
    expect(updated.analysis.questions.length).toBeLessThan(initial.questions.length);
    expect(updated.pendingDeliverables.length).toBeLessThan(initial.pendingDeliverables.length);
    expect(updated.analysis.clarityScore).toBeGreaterThan(initial.clarityScore);

    // Every newly confirmed requirement must point to its exact quote inside the combined request
    for (const item of updated.addedConfirmed) {
      expect(updated.analysis.originalRequest.slice(item.startIndex, item.endIndex)).toBe(item.quote);
    }
  });

  it('adds new follow-up questions when the client reply introduces fresh ambiguities', () => {
    const initial = analyzeClientRequest(
      'I need a 5 page portfolio website. Budget is $3,000, launch by May 10, hosted on Vercel, 2 revision rounds, I will provide all copy and photos.',
    );

    const reply = 'We also want a modern blog section added soon.';
    const updated = applyClientReply(initial, reply, initial.deliverables, initial.pendingDeliverables);

    expect(updated.analysis.unclear.some((u) => /modern|soon/i.test(u.phrase))).toBe(true);
    expect(updated.analysis.questions.some((q) => /modern|visual direction|deadline|soon/i.test(`${q.question} ${q.context}`))).toBe(true);
  });

  it('handles natural reply phrasing and changes the generated email draft', () => {
    const initial = analyzeClientRequest(
      'Hi, I need a modern e-commerce website. Finish it ASAP and I will share the logo later.',
    );
    const draftBefore = generateEmailDraft(initial, { tone: 'professional', length: 'balanced' });

    const naturalReply =
      'Budget is 5000, target launch March 20, five pages, minimal style, we will send the logo and copy, two revisions.';
    const updated = applyClientReply(initial, naturalReply, initial.deliverables, initial.pendingDeliverables);
    const draftAfter = generateEmailDraft(updated.analysis, { tone: 'professional', length: 'balanced' });

    expect(updated.addedConfirmed.some((c) => c.category === 'Budget')).toBe(true);
    expect(updated.addedConfirmed.some((c) => c.category === 'Deadline')).toBe(true);
    expect(draftAfter.subject).not.toBe(draftBefore.subject);
    expect(draftAfter.body).not.toBe(draftBefore.body);
    expect(draftAfter.body.toLowerCase()).toContain('stated budget');
  });
});
