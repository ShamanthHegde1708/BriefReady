import { createServer as createHttpServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const tempDir = mkdtempSync(resolve(tmpdir(), 'briefready-features-'));
process.env.DATA_DIR = tempDir;
delete process.env.DATABASE_URL;
delete process.env.OPENAI_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.ANTHROPIC_API_KEY;

describe('Reminders, Timelines/Calendar, Digital Sign-Offs & Simulated Courtroom APIs', () => {
  let server: ReturnType<typeof createHttpServer>;
  let baseUrl = '';
  let userACookie = '';
  let userBCookie = '';

  beforeAll(async () => {
    const { app } = await import('./index.ts');
    server = createHttpServer(app);
    await new Promise<void>((resolveListen) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolveListen();
      });
    });

    const regA = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Developer Alpha',
        email: 'alpha@studio.test',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      }),
    });
    expect(regA.status).toBe(201);
    userACookie = regA.headers.get('set-cookie')?.split(';')[0] ?? '';

    const regB = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Developer Beta',
        email: 'beta@studio.test',
        password: 'StrongPassword123!',
        acceptedTerms: true,
      }),
    });
    expect(regB.status).toBe(201);
    userBCookie = regB.headers.get('set-cookie')?.split(';')[0] ?? '';
  }, 30000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('supports Reminders, Timelines/ICS, Digital Sign-Offs, and 7-stage Simulated Courtroom with strict user isolation', async () => {
    // 1. Create a brief for User A with confirmed, unclear, and later scope-change evidence
    const briefRes = await fetch(`${baseUrl}/briefs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userACookie },
      body: JSON.stringify({
        title: 'Storefront Revamp',
        originalRequest:
          'Need a storefront with product catalog and Stripe checkout.\n\n--- Scope change approved ---\nClient later asked for a custom CRM analytics dashboard.',
        analysis: {
          confirmed: [
            { id: 'c1', title: 'Product catalog', category: 'Pages', quote: 'product catalog' },
            { id: 'c2', title: 'Stripe checkout', category: 'Features', quote: 'Stripe checkout' },
          ],
          unclear: [
            {
              id: 'u1',
              phrase: 'modern styling',
              whyUnclear: 'Subjective visual target',
              clarificationNeeded: 'Which reference sites do you prefer?',
            },
          ],
          missing: [
            {
              id: 'm1',
              topic: 'Refund workflow rules',
              category: 'Scope',
              description: 'Not mentioned',
              impact: 'Affects admin work',
            },
          ],
        },
        briefSections: [
          { id: 's1', key: 'confirmedScope', number: '01', title: 'Confirmed scope', items: ['Product catalog', 'Stripe checkout'] },
          { id: 's2', key: 'outstandingDecisions', number: '02', title: 'Outstanding decisions', items: ['To be confirmed'] },
        ],
        deliverables: [{ id: 'd1', name: 'Product catalog', description: 'Storefront catalog', status: 'Confirmed', checked: false }],
        questions: [{ id: 'q1', priority: 'high', question: 'What are the refund rules?', context: 'Missing' }],
      }),
    });
    expect(briefRes.status).toBe(201);
    const { brief } = await briefRes.json();

    // 2. Digital Sign-Off & Client Portal flow
    const createApr = await fetch(`${baseUrl}/approvals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userACookie },
      body: JSON.stringify({
        briefId: brief.id,
        kind: 'brief',
        title: 'Storefront Revamp — Baseline Brief',
        summary: 'Product catalog and Stripe checkout included.',
        items: ['Product catalog', 'Stripe checkout'],
        clientName: 'Taylor Client',
        clientEmail: 'taylor@client.test',
      }),
    });
    expect(createApr.status).toBe(201);
    const { approval } = await createApr.json();
    expect(approval.version).toBe('v1.0');
    expect(approval.snapshotHash).toMatch(/^[a-f0-9]{64}$/);
    const shareToken = new URL(approval.shareUrl).pathname.split('/').pop()!;

    // 3. Auto-Reminders detects BOTH unanswered questions and pending approval
    const remRes = await fetch(`${baseUrl}/reminders`, { headers: { Cookie: userACookie } });
    expect(remRes.status).toBe(200);
    const remJson = await remRes.json();
    expect(remJson.reminders.length).toBeGreaterThanOrEqual(2);

    // Sign off via public client portal
    const pubView = await fetch(`${baseUrl}/approvals/public/${shareToken}`);
    expect(pubView.status).toBe(200);
    const pubSign = await fetch(`${baseUrl}/approvals/public/${shareToken}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision: 'approved',
        signedByName: 'Taylor Client',
        signedByEmail: 'taylor@client.test',
        comment: 'Confirmed baseline!',
      }),
    });
    expect(pubSign.status).toBe(200);
    const signedPayload = await pubSign.json();
    expect(signedPayload.approval.status).toBe('approved');
    expect(signedPayload.approval.events.some((e: { type: string }) => e.type === 'approved')).toBe(true);

    // 4. Timeline & Google Calendar ICS generation + tokenized feed
    const tlGen = await fetch(`${baseUrl}/timelines/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userACookie },
      body: JSON.stringify({ briefId: brief.id, startDate: '2027-03-01', targetLaunchDate: '2027-04-01' }),
    });
    expect(tlGen.status).toBe(201);
    const { timeline } = await tlGen.json();
    expect(timeline.phases).toHaveLength(4);

    const calStatus = await fetch(`${baseUrl}/calendar/status`, { headers: { Cookie: userACookie } });
    const { feedUrl } = await calStatus.json();
    expect(feedUrl).toContain('/api/calendar/feed/');
    const feedPath = new URL(feedUrl).pathname;
    const feedRes = await fetch(`${baseUrl.replace(/\/api$/, '')}${feedPath}`);
    expect(feedRes.status).toBe(200);
    const feedBody = await feedRes.text();
    expect(feedBody).toContain('BEGIN:VCALENDAR');
    expect(feedBody).toContain('Storefront Revamp');

    // 5. Simulated Courtroom: create case, advance stages 1->7, test cross-exam response, and isolate across users
    const caseRes = await fetch(`${baseUrl}/courtroom/cases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userACookie },
      body: JSON.stringify({
        briefId: brief.id,
        disputedFeature: 'CRM analytics dashboard',
        clientName: 'Taylor Client',
        developerName: 'Developer Alpha',
      }),
    });
    expect(caseRes.status).toBe(201);
    const { caseRecord } = await caseRes.json();
    expect(caseRecord.aiMode).toBe('evidence-engine');
    expect(caseRecord.turns).toHaveLength(7);
    expect(caseRecord.evidence.length).toBeGreaterThan(0);
    expect(caseRecord.verdict.outcome).toBe('The feature was introduced after the agreed scope.');
    expect(caseRecord.verdict.disclaimer).toMatch(/not legal advice/i);

    const advRes = await fetch(`${baseUrl}/courtroom/cases/${caseRecord.id}/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userACookie },
      body: JSON.stringify({ stage: 5 }),
    });
    expect(advRes.status).toBe(200);
    expect((await advRes.json()).caseRecord.currentStage).toBe(5);

    // Strict User B isolation across all endpoints
    expect((await fetch(`${baseUrl}/timelines/${timeline.id}/ics`, { headers: { Cookie: userBCookie } })).status).toBe(404);
    expect((await fetch(`${baseUrl}/approvals/${approval.id}`, { method: 'DELETE', headers: { Cookie: userBCookie } })).status).toBe(404);
    expect((await fetch(`${baseUrl}/courtroom/cases/${caseRecord.id}/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userBCookie },
      body: JSON.stringify({ stage: 7 }),
    })).status).toBe(404);
    expect((await fetch(`${baseUrl}/courtroom/cases`, { headers: { Cookie: userBCookie } }).then((r) => r.json())).cases).toHaveLength(0);
  });
});
