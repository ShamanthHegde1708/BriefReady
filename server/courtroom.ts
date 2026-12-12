import type {
  ApprovalRecord,
  BriefRecord,
  CourtroomCaseRecord,
  CourtroomEvidenceClass,
  CourtroomEvidenceItem,
  CourtroomTurn,
  CourtroomVerdict,
  CourtroomVerdictOutcome,
  EmailRecord,
} from './db.js';

export type DetectedAiProvider = 'openai' | 'gemini' | 'anthropic' | null;

export function detectAiProvider(): DetectedAiProvider {
  if (process.env.OPENAI_API_KEY?.trim()) return 'openai';
  if (process.env.GEMINI_API_KEY?.trim()) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  return null;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our', 'will', 'need',
  'want', 'should', 'have', 'been', 'were', 'was', 'are', 'but', 'not', 'you', 'they', 'their',
  'project', 'feature', 'system', 'website', 'app', 'page', 'pages', 'client', 'developer',
]);

const SYNONYM_GROUPS: string[][] = [
  ['payment', 'payments', 'stripe', 'paypal', 'razorpay', 'checkout', 'billing', 'refund', 'invoice'],
  ['auth', 'login', 'signup', 'oauth', 'sso', '2fa', 'account', 'password', 'session'],
  ['analytics', 'reporting', 'dashboard', 'metrics', 'chart', 'charts', 'insights', 'tracking'],
  ['mobile', 'responsive', 'ios', 'android', 'tablet', 'phone'],
  ['blog', 'cms', 'articles', 'posts', 'editor'],
  ['search', 'filter', 'filters', 'sorting'],
  ['admin', 'portal', 'role', 'roles', 'permissions'],
  ['dark', 'theme', 'themes', 'styling', 'design', 'modern', 'logo', 'brand', 'branding'],
  ['hosting', 'deploy', 'deployment', 'vercel', 'netlify', 'aws', 'domain', 'ssl'],
  ['seo', 'sitemap', 'meta', 'performance', 'speed'],
  ['export', 'pdf', 'csv', 'download'],
  ['calendar', 'schedule', 'booking', 'appointment', 'reminders'],
];

function tokenize(text: string): string[] {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  const expanded = new Set(base);
  for (const token of base) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(token)) {
        for (const syn of group) expanded.add(syn);
      }
    }
  }
  return Array.from(expanded);
}

function scoreMatch(featureTokens: string[], text: string): number {
  if (!text.trim() || featureTokens.length === 0) return 0;
  const lower = text.toLowerCase();
  let hits = 0;
  for (const token of featureTokens) {
    if (lower.includes(token)) hits += 1;
  }
  return hits;
}

interface RawAnalysisShape {
  originalRequest?: string;
  confirmed?: Array<{ id?: string; title?: string; category?: string; quote?: string }>;
  unclear?: Array<{ id?: string; phrase?: string; whyUnclear?: string; clarificationNeeded?: string }>;
  missing?: Array<{ id?: string; topic?: string; category?: string; description?: string; impact?: string }>;
  questions?: Array<{ id?: string; priority?: string; question?: string; context?: string }>;
  briefSections?: Array<{ id?: string; key?: string; title?: string; items?: string[] }>;
}

export function gatherProjectEvidence(input: {
  brief: BriefRecord;
  emails: EmailRecord[];
  approvals: ApprovalRecord[];
  supportingDocs: Array<{ id: string; title: string; content: string; addedAt: string }>;
  disputedFeature: string;
}): CourtroomEvidenceItem[] {
  const featureTokens = tokenize(input.disputedFeature);
  const analysis = (input.brief.analysis ?? {}) as RawAnalysisShape;
  const evidence: CourtroomEvidenceItem[] = [];
  let seq = 1;
  const nextId = () => `E${seq++}`;

  const rawParts = (input.brief.originalRequest || '')
    .split(/\n\n---\s*(Client reply|Scope change[^-]*)\s*---\n/i)
    .map((s) => s.trim())
    .filter(Boolean);

  // Part 0 is the original initial request
  const initialRequest = rawParts[0] || input.brief.originalRequest || '';
  if (initialRequest) {
    const score = scoreMatch(featureTokens, initialRequest);
    const hasAmbiguousHit = /\b(modern|nice|soon|asap|good|simple|fast|basic|etc)\b/i.test(initialRequest);
    evidence.push({
      id: nextId(),
      label: 'Initial client request',
      sourceType: 'original_request',
      sourceTitle: `${input.brief.title} — Original Message`,
      excerpt: initialRequest.slice(0, 700),
      timestamp: input.brief.createdAt,
      classification:
        score >= 2
          ? hasAmbiguousHit
            ? 'Implied'
            : 'Mentioned but unconfirmed'
          : score === 1
            ? 'Implied'
            : 'Insufficient evidence',
      relevanceScore: score,
    });
  }

  // Subsequent tagged segments (Client reply or Scope change)
  for (let i = 1; i < rawParts.length; i += 2) {
    const tag = rawParts[i] || '';
    const body = rawParts[i + 1] || '';
    if (!body) continue;
    const isScopeChange = /scope change/i.test(tag);
    const score = scoreMatch(featureTokens, body);
    evidence.push({
      id: nextId(),
      label: isScopeChange ? 'Later scope change note' : 'Client clarification reply',
      sourceType: isScopeChange ? 'scope_change' : 'clarification',
      sourceTitle: isScopeChange ? 'Merged Scope Change Request' : 'Client Reply Transcript',
      excerpt: body.slice(0, 600),
      timestamp: input.brief.updatedAt,
      classification: score > 0 ? (isScopeChange ? 'Out of scope' : 'Explicitly promised') : 'Insufficient evidence',
      relevanceScore: score,
    });
  }

  // Confirmed requirements
  if (Array.isArray(analysis.confirmed)) {
    for (const c of analysis.confirmed) {
      const combined = `${c.title ?? ''} ${c.quote ?? ''}`;
      const score = scoreMatch(featureTokens, combined);
      if (score > 0 || evidence.length < 4) {
        evidence.push({
          id: nextId(),
          label: `Confirmed: ${c.title || 'Requirement'}`,
          sourceType: 'confirmed_requirement',
          sourceTitle: `Confirmed Requirement (${c.category || 'Scope'})`,
          excerpt: c.quote ? `${c.title} — Exact quote: "${c.quote}"` : String(c.title || ''),
          classification: score > 0 ? 'Explicitly promised' : 'Out of scope',
          relevanceScore: score,
        });
      }
    }
  }

  // Unclear items
  if (Array.isArray(analysis.unclear)) {
    for (const u of analysis.unclear) {
      const combined = `${u.phrase ?? ''} ${u.whyUnclear ?? ''} ${u.clarificationNeeded ?? ''}`;
      const score = scoreMatch(featureTokens, combined);
      if (score > 0) {
        evidence.push({
          id: nextId(),
          label: `Unclear phrase: "${u.phrase}"`,
          sourceType: 'clarification',
          sourceTitle: 'Flagged Unclear Requirement',
          excerpt: `"${u.phrase}" — ${u.whyUnclear}. Open question: ${u.clarificationNeeded}`,
          classification: 'Mentioned but unconfirmed',
          relevanceScore: score + 1,
        });
      }
    }
  }

  // Missing decisions
  if (Array.isArray(analysis.missing)) {
    for (const m of analysis.missing) {
      const combined = `${m.topic ?? ''} ${m.description ?? ''} ${m.impact ?? ''}`;
      const score = scoreMatch(featureTokens, combined);
      if (score > 0) {
        evidence.push({
          id: nextId(),
          label: `Missing decision: ${m.topic}`,
          sourceType: 'clarification',
          sourceTitle: `Missing from Brief (${m.category || 'Scope'})`,
          excerpt: `${m.topic}: ${m.description} (Impact: ${m.impact})`,
          classification: 'Mentioned but unconfirmed',
          relevanceScore: score + 1,
        });
      }
    }
  }

  // Generated project brief sections
  if (Array.isArray(input.brief.briefSections)) {
    for (const sec of input.brief.briefSections) {
      const itemsText = (sec.items ?? []).join('; ');
      const score = scoreMatch(featureTokens, `${sec.title ?? ''} ${itemsText}`);
      if (score > 0 || /confirmedScope|deliverables|outstandingDecisions/i.test(String(sec.key ?? ''))) {
        const hasTbd = (sec.items ?? []).some((i) => /to be confirmed/i.test(i));
        evidence.push({
          id: nextId(),
          label: `Brief section: ${sec.title}`,
          sourceType: 'project_brief',
          sourceTitle: `Project Brief §${sec.number ?? ''} ${sec.title ?? ''}`.trim(),
          excerpt: itemsText || 'To be confirmed',
          timestamp: input.brief.updatedAt,
          classification:
            score > 0
              ? hasTbd
                ? 'Contradictory'
                : 'Explicitly promised'
              : 'Out of scope',
          relevanceScore: score,
        });
      }
    }
  }

  // Recorded approvals / digital sign-offs
  for (const app of input.approvals) {
    const text = `${app.title} ${app.summary} ${app.items.join('; ')} ${app.clientComment ?? ''}`;
    const score = scoreMatch(featureTokens, text);
    let cls: CourtroomEvidenceClass = 'Insufficient evidence';
    if (score > 0) {
      if (app.kind === 'scope_change') {
        cls = app.status === 'approved' ? 'Explicitly promised' : 'Out of scope';
      } else if (app.status === 'approved') {
        cls = 'Explicitly promised';
      } else if (app.status === 'changes_requested') {
        cls = 'Contradictory';
      } else {
        cls = 'Mentioned but unconfirmed';
      }
    } else if (app.status === 'approved' && app.kind === 'brief') {
      cls = 'Out of scope';
    }
    evidence.push({
      id: nextId(),
      label: `Sign-off (${app.kind.replace('_', ' ')} ${app.version})`,
      sourceType: 'approval',
      sourceTitle: `Digital Sign-Off · ${app.title} [${app.status}]`,
      excerpt: `${app.summary}${app.items.length ? ` Items: ${app.items.slice(0, 6).join(', ')}` : ''}${app.signedAt ? ` (Signed by ${app.signedByName || app.clientName} at ${app.signedAt})` : ' (Pending approval)'}`,
      timestamp: app.signedAt ?? app.updatedAt,
      classification: cls,
      relevanceScore: score + (app.status === 'approved' ? 1 : 0),
    });
  }

  // Recorded emails
  for (const email of input.emails.slice(0, 6)) {
    const combined = `${email.subject} ${email.body}`;
    const score = scoreMatch(featureTokens, combined);
    evidence.push({
      id: nextId(),
      label: `Email (${email.status}): ${email.subject.slice(0, 48)}`,
      sourceType: 'communication',
      sourceTitle: `Project Communication (${email.status === 'sent' ? `Sent to ${email.to}` : 'Unsent draft'})`,
      excerpt: `${email.subject}\n\n${email.body.slice(0, 450)}`,
      timestamp: email.sentAt ?? email.updatedAt,
      classification:
        score > 0
          ? email.status === 'sent'
            ? 'Mentioned but unconfirmed'
            : 'Insufficient evidence'
          : 'Insufficient evidence',
      relevanceScore: score,
    });
  }

  // Supporting documents
  for (const doc of input.supportingDocs) {
    const score = scoreMatch(featureTokens, `${doc.title} ${doc.content}`);
    const hasConflict = /\b(not included|excluded|declined|removed|out of scope|later)\b/i.test(doc.content);
    evidence.push({
      id: nextId(),
      label: `Supporting doc: ${doc.title}`,
      sourceType: 'supporting_doc',
      sourceTitle: `Submitted Supporting Record — ${doc.title}`,
      excerpt: doc.content.slice(0, 600),
      timestamp: doc.addedAt,
      classification:
        score > 0 ? (hasConflict ? 'Contradictory' : 'Implied') : 'Insufficient evidence',
      relevanceScore: score,
    });
  }

  return evidence.slice(0, 24);
}

const VALID_VERDICTS: CourtroomVerdictOutcome[] = [
  'Developer fulfilled the agreed requirements.',
  "Client's claim is supported by the original agreement.",
  'The requirement was ambiguous and should have been clarified.',
  'The feature was introduced after the agreed scope.',
  'Insufficient evidence to reach a conclusion.',
];

function evaluateEvidenceDeterministic(
  caseMeta: {
    caseTitle: string;
    projectTitle: string;
    clientName: string;
    developerName: string;
    disputedFeature: string;
    claimSummary: string;
  },
  evidence: CourtroomEvidenceItem[],
  benchAnswers: Array<{ question: string; answer: string; answeredAt: string }> = [],
): { turns: CourtroomTurn[]; verdict: CourtroomVerdict } {
  const now = new Date().toISOString();
  const explicit = evidence.filter((e) => e.classification === 'Explicitly promised' && e.relevanceScore > 0);
  const implied = evidence.filter((e) => e.classification === 'Implied' && e.relevanceScore > 0);
  const unconfirmed = evidence.filter((e) => e.classification === 'Mentioned but unconfirmed' && e.relevanceScore > 0);
  const contradictory = evidence.filter((e) => e.classification === 'Contradictory' && e.relevanceScore > 0);
  const outOfScopeLate = evidence.filter(
    (e) => e.classification === 'Out of scope' && e.sourceType === 'scope_change' && e.relevanceScore > 0,
  );
  const approvedScopeChange = explicit.filter((e) => e.sourceType === 'approval' || e.sourceType === 'scope_change');
  const confirmedDirect = explicit.filter((e) => e.sourceType === 'confirmed_requirement' || e.sourceType === 'project_brief');
  const approvals = evidence.filter((e) => e.sourceType === 'approval');

  const clientIds = [...explicit, ...implied, ...unconfirmed].slice(0, 5).map((e) => e.id);
  const devIds = [
    ...unconfirmed,
    ...contradictory,
    ...outOfScopeLate,
    ...approvals.filter((a) => a.classification === 'Out of scope'),
  ]
    .slice(0, 5)
    .map((e) => e.id);
  const allRelevant = [...explicit, ...implied, ...unconfirmed, ...contradictory, ...outOfScopeLate];

  const citeList = (ids: string[]) => (ids.length > 0 ? ids.map((id) => `[${id}]`).join(', ') : 'none on record');

  let outcome: CourtroomVerdictOutcome;
  let confidenceLevel: 'High' | 'Medium' | 'Low';
  let confidencePercent: number;
  let confidenceReasoning: string;
  let recommendedResolution: string;

  if (allRelevant.length === 0) {
    outcome = 'Insufficient evidence to reach a conclusion.';
    confidenceLevel = 'Low';
    confidencePercent = 34;
    confidenceReasoning =
      'Neither the original request, confirmed requirements, emails, nor signed approvals mention the disputed feature with verifiable quotes.';
    recommendedResolution =
      'Provide the original message, signed brief revision, or written confirmation referencing this feature before assigning responsibility.';
  } else if (outOfScopeLate.length > 0 && confirmedDirect.length === 0) {
    outcome = 'The feature was introduced after the agreed scope.';
    confidenceLevel = 'High';
    confidencePercent = 84;
    confidenceReasoning = `Evidence shows "${caseMeta.disputedFeature}" appeared only in post-agreement scope change records (${citeList(outOfScopeLate.map((e) => e.id))}) rather than confirmed initial requirements.`;
    recommendedResolution =
      'Handle the feature via a formal change order / signed scope-change agreement with revised timeline and budget rather than treating it as an original omission.';
  } else if (confirmedDirect.length > 0 && unconfirmed.length === 0 && contradictory.length === 0) {
    outcome = "Client's claim is supported by the original agreement.";
    confidenceLevel = 'High';
    confidencePercent = 88;
    confidenceReasoning = `Confirmed scope records (${citeList(confirmedDirect.map((e) => e.id))}) directly quote or include "${caseMeta.disputedFeature}" without unresolved clarification flags.`;
    recommendedResolution =
      'Deliver or remedy the missing confirmed capability per the baseline agreement, or mutually agree on a corrective milestone with zero ambiguity.';
  } else if (unconfirmed.length > 0 || implied.length > 0 || contradictory.length > 0) {
    if (explicit.length === 0 && unconfirmed.length === 0 && contradictory.length === 0 && approvals.some((a) => a.classification === 'Out of scope')) {
      outcome = 'Developer fulfilled the agreed requirements.';
      confidenceLevel = 'Medium';
      confidencePercent = 76;
      confidenceReasoning = `Recorded signed brief approvals (${citeList(approvals.map((a) => a.id))}) omitted "${caseMeta.disputedFeature}" as a confirmed deliverable, while only weak implied phrasing existed.`;
      recommendedResolution =
        'Confirm delivery against the signed baseline checklist and scope any newly requested enhancements separately.';
    } else {
      outcome = 'The requirement was ambiguous and should have been clarified.';
      confidenceLevel = unconfirmed.length + contradictory.length >= 2 ? 'High' : 'Medium';
      confidencePercent = unconfirmed.length + contradictory.length >= 2 ? 81 : 68;
      confidenceReasoning = `BriefReady flagged open questions, "To be confirmed" markers, or contradictory statements around "${caseMeta.disputedFeature}" (${citeList([...unconfirmed, ...contradictory, ...implied].map((e) => e.id))}), meaning neither side locked down acceptance criteria.`;
      recommendedResolution =
        'Hold a brief alignment check using the flagged open questions, agree on an explicit minimal definition of done, and share the cost/timeline impact cleanly.';
    }
  } else if (approvedScopeChange.length === 0 && approvals.some((a) => a.classification === 'Out of scope')) {
    outcome = 'Developer fulfilled the agreed requirements.';
    confidenceLevel = 'High';
    confidencePercent = 82;
    confidenceReasoning = `The approved project baseline (${citeList(approvals.map((a) => a.id))}) covers the agreed items without confirming "${caseMeta.disputedFeature}".`;
    recommendedResolution =
      'Close out the baseline milestone and treat this feature as a fresh Phase 2 / follow-up enhancement.';
  } else {
    outcome = 'Insufficient evidence to reach a conclusion.';
    confidenceLevel = 'Low';
    confidencePercent = 45;
    confidenceReasoning = 'The recorded evidence has mixed signals and lacks a signed confirmation or explicit rejection.';
    recommendedResolution =
      'Upload additional written correspondence or clarify the missing terms via a recorded digital sign-off.';
  }

  const turns: CourtroomTurn[] = [
    {
      id: 'trn-1',
      stage: 1,
      stageTitle: 'Case Introduction',
      speakerRole: 'judge',
      speakerName: 'Hon. Neutral Bench (BriefReady Scope Assessor)',
      headline: `Opening assessment for "${caseMeta.disputedFeature}"`,
      statement: `Session convened in "${caseMeta.caseTitle}" regarding project "${caseMeta.projectTitle}". ${caseMeta.clientName} (Client) contends that "${caseMeta.disputedFeature}" should have been delivered${caseMeta.claimSummary ? ` ("${caseMeta.claimSummary}")` : ''}; ${caseMeta.developerName} (Developer) maintains scope boundaries apply. The Bench admits ${evidence.length} traceable record${evidence.length === 1 ? '' : 's'} into examination and reminds both parties that only recorded project statements — never unverified assumptions — carry weight.`,
      citedEvidenceIds: evidence.slice(0, 3).map((e) => e.id),
      timestamp: now,
    },
    {
      id: 'trn-2',
      stage: 2,
      stageTitle: "Client's Argument",
      speakerRole: 'client_lawyer',
      speakerName: "Counsel for Client",
      headline: `Why ${caseMeta.clientName} expected "${caseMeta.disputedFeature}"`,
      statement:
        clientIds.length > 0
          ? `Your Honor, examining ${citeList(clientIds)}, the client's expectation did not appear out of nowhere. ${
              explicit.length > 0
                ? `Explicit records (${citeList(explicit.map((e) => e.id))}) reference related requirements directly.`
                : implied.length > 0
                  ? `Statements in the project intake (${citeList(implied.map((e) => e.id))}) reasonably led the client to believe this functionality was part of the deliverable.`
                  : `Even where marked unconfirmed (${citeList(unconfirmed.map((e) => e.id))}), the client brought up the topic early and expected clarity rather than silent omission.`
            }`
          : `Your Honor, the client understood "${caseMeta.disputedFeature}" to be standard for "${caseMeta.projectTitle}", though we acknowledge the currently stored logs contain limited direct citations on record.`,
      citedEvidenceIds: clientIds,
      timestamp: now,
    },
    {
      id: 'trn-3',
      stage: 3,
      stageTitle: "Developer's Defence",
      speakerRole: 'developer_lawyer',
      speakerName: "Counsel for Developer",
      headline: 'Strict reliance on confirmed and signed scope',
      statement:
        devIds.length > 0 || approvals.length > 0
          ? `Your Honor, BriefReady enforces one rule: if it was not clarified and confirmed, it was never locked scope. Reviewing ${citeList(devIds.length > 0 ? devIds : approvals.map((a) => a.id))}, ${
              unconfirmed.length > 0
                ? `this requirement remained explicitly flagged as unclear or unconfirmed (${citeList(unconfirmed.map((e) => e.id))}) awaiting client answers.`
                : outOfScopeLate.length > 0
                  ? `this item surfaced only as a post-baseline change request (${citeList(outOfScopeLate.map((e) => e.id))}) rather than in the confirmed agreement.`
                  : `the agreed brief and deliverables (${citeList(approvals.map((a) => a.id))}) reflect what the developer committed to build.`
            }`
          : `Your Honor, the defence notes there is no confirmed requirement or signed approval record showing "${caseMeta.disputedFeature}" was ever agreed upon with acceptance criteria.`,
      citedEvidenceIds: devIds.length > 0 ? devIds : approvals.slice(0, 2).map((a) => a.id),
      timestamp: now,
    },
    {
      id: 'trn-4',
      stage: 4,
      stageTitle: 'Evidence Examination',
      speakerRole: 'judge',
      speakerName: 'Hon. Neutral Bench (BriefReady Scope Assessor)',
      headline: `Bench classification across ${evidence.length} project records`,
      statement: `The Bench classifies each record chronologically: ${explicit.length} Explicitly promised, ${implied.length} Implied, ${unconfirmed.length} Mentioned but unconfirmed, ${contradictory.length} Contradictory, and ${outOfScopeLate.length} Out-of-scope additions. Inspect any evidence badge below to verify the exact source quote verbatim.`,
      citedEvidenceIds: allRelevant.slice(0, 6).map((e) => e.id),
      timestamp: now,
    },
    {
      id: 'trn-5',
      stage: 5,
      stageTitle: 'Cross-Examination & Rebuttal',
      speakerRole: explicit.length > unconfirmed.length ? 'client_lawyer' : 'developer_lawyer',
      speakerName: explicit.length > unconfirmed.length ? 'Counsel for Client & Rebuttal' : 'Counsel for Developer & Rebuttal',
      headline: 'Challenging ambiguity vs. written scope discipline',
      statement:
        contradictory.length > 0
          ? `Both counsel clash over ${citeList(contradictory.map((e) => e.id))}: client counsel argues the broader topic appeared in early project notes, while developer counsel points out "To be confirmed" placeholders and unanswered clarifications prevented a binding commitment.`
          : unconfirmed.length > 0
            ? `Developer counsel challenges opposing counsel on ${citeList(unconfirmed.map((e) => e.id))}: unresolved clarification items were raised explicitly before build completion. Client counsel counters that vague phrasing in the initial brief required proactive confirmation.`
            : `Both counsel review ${citeList(allRelevant.slice(0, 4).map((e) => e.id))} to weigh whether any implied expectations crossed into confirmed scope. You may also submit additional rebuttal notes or supporting documents before closing.`,
      citedEvidenceIds: allRelevant.slice(0, 4).map((e) => e.id),
      timestamp: now,
    },
    {
      id: 'trn-6',
      stage: 6,
      stageTitle: "Judge's Bench Questions",
      speakerRole: 'judge',
      speakerName: 'Hon. Neutral Bench (BriefReady Scope Assessor)',
      headline: 'Probing missing confirmations & timeline of agreement',
      statement:
        benchAnswers.length > 0
          ? `The Bench notes ${benchAnswers.length} party response(s) entered on record: "${benchAnswers[benchAnswers.length - 1].answer.slice(0, 200)}". Weighing those answers alongside the stored brief artifacts before issuing the final scope assessment.`
          : unconfirmed.length > 0
            ? `Question for both parties: Why was "${unconfirmed[0].label}" (${unconfirmed[0].id}) left unresolved or marked "To be confirmed" rather than closed with a written sign-off before development began?`
            : `Question for both parties: Is there any signed approval or written email confirming "${caseMeta.disputedFeature}" with concrete acceptance criteria that is not yet attached to this case?`,
      questionPrompt:
        unconfirmed.length > 0
          ? `Did the client ever answer or approve "${unconfirmed[0].label}" outside these saved records?`
          : `Do you have any additional email, invoice, or note explicitly confirming or declining "${caseMeta.disputedFeature}"?`,
      citedEvidenceIds: [...unconfirmed, ...contradictory, ...approvals].slice(0, 4).map((e) => e.id),
      timestamp: now,
    },
    {
      id: 'trn-7',
      stage: 7,
      stageTitle: 'Final Verdict Delivered',
      speakerRole: 'judge',
      speakerName: 'Hon. Neutral Bench (BriefReady Scope Assessor)',
      headline: outcome,
      statement: `${confidenceReasoning} Recommended path forward: ${recommendedResolution}`,
      citedEvidenceIds: allRelevant.slice(0, 5).map((e) => e.id),
      timestamp: now,
    },
  ];

  const verdict: CourtroomVerdict = {
    outcome,
    summaryOfDispute: `Dispute over whether "${caseMeta.disputedFeature}" was included in the agreed scope of "${caseMeta.projectTitle}" between ${caseMeta.clientName} (Client) and ${caseMeta.developerName} (Developer).`,
    clientStrongestArguments:
      clientIds.length > 0
        ? [
            ...(explicit.length > 0
              ? [`Related requirements appear in confirmed records: ${explicit.map((e) => `[${e.id}] ${e.label}`).slice(0, 2).join('; ')}.`]
              : []),
            ...(implied.length > 0
              ? [`Early request context implied the capability: ${implied.map((e) => `[${e.id}] ${e.label}`).slice(0, 2).join('; ')}.`]
              : []),
            ...(unconfirmed.length > 0
              ? [`Topic was surfaced early even if clarity stayed open: ${unconfirmed.map((e) => `[${e.id}] ${e.label}`).slice(0, 2).join('; ')}.`]
              : []),
          ]
        : ['No explicit written quote in the saved project records confirms the client requested this exact feature.'],
    developerStrongestArguments:
      devIds.length > 0 || approvals.length > 0
        ? [
            ...(unconfirmed.length > 0
              ? [`Clarification remained pending/unconfirmed: ${unconfirmed.map((e) => `[${e.id}] ${e.label}`).slice(0, 2).join('; ')}.`]
              : []),
            ...(outOfScopeLate.length > 0
              ? [`Feature surfaced only after initial baseline via scope change notes: ${outOfScopeLate.map((e) => `[${e.id}] ${e.label}`).join('; ')}.`]
              : []),
            ...(approvals.length > 0
              ? [`Digital sign-off/brief snapshot records reflect only confirmed baseline items (${approvals.map((a) => `[${a.id}]`).join(', ')}).`]
              : []),
          ]
        : ['No signed brief acceptance criteria lock in this feature, though clarifying ambiguous requests earlier would prevent this gap.'],
    supportingEvidenceClient: clientIds.map((id) => {
      const item = evidence.find((e) => e.id === id);
      return item ? `[${item.id}] ${item.label} (${item.classification})` : id;
    }),
    supportingEvidenceDeveloper: devIds.map((id) => {
      const item = evidence.find((e) => e.id === id);
      return item ? `[${item.id}] ${item.label} (${item.classification})` : id;
    }),
    missingOrUnclearRequirements: unconfirmed.map((e) => `[${e.id}] ${e.label}`),
    contradictionsIdentified: contradictory.map((e) => `[${e.id}] ${e.label} — "${e.excerpt.slice(0, 120)}"`),
    finalAssessment: confidenceReasoning,
    confidenceLevel,
    confidencePercent,
    confidenceReasoning,
    recommendedResolution,
    disclaimer: 'Simulated project-scope assessment grounded in BriefReady records — not legal advice or a binding legal judgment.',
  };

  return { turns, verdict };
}

async function tryExternalAiEnhancement(input: {
  provider: Exclude<DetectedAiProvider, null>;
  caseMeta: {
    caseTitle: string;
    projectTitle: string;
    clientName: string;
    developerName: string;
    disputedFeature: string;
    claimSummary: string;
  };
  evidence: CourtroomEvidenceItem[];
  benchAnswers: Array<{ question: string; answer: string; answeredAt: string }>;
}): Promise<{ turns: CourtroomTurn[]; verdict: CourtroomVerdict } | null> {
  const validIds = new Set(input.evidence.map((e) => e.id));
  const evidenceText = input.evidence
    .map((e) => `[${e.id}] (${e.sourceType} | ${e.classification}) ${e.sourceTitle}: ${e.excerpt}`)
    .join('\n');
  const answersText = input.benchAnswers.length
    ? `\nAdditional party answers submitted during bench questioning:\n${input.benchAnswers.map((a, idx) => `${idx + 1}. Q: ${a.question}\nA: ${a.answer}`).join('\n')}`
    : '';

  const systemPrompt = `You are BriefReady's Simulated Courtroom engine. Examine ONLY the supplied project evidence and produce a fair, grounded 7-stage project scope assessment. NEVER invent conversations, promises, quotes, or evidence IDs. Every citedEvidenceIds entry MUST be one of the supplied [E#] IDs. Output strictly valid JSON matching this schema: {"turns":[{"stage":1,"headline":"","statement":"","citedEvidenceIds":["E1"],"questionPrompt":""}],"verdict":{"outcome":"one of: ${VALID_VERDICTS.join(' | ')}","summaryOfDispute":"","clientStrongestArguments":[""],"developerStrongestArguments":[""],"supportingEvidenceClient":[""],"supportingEvidenceDeveloper":[""],"missingOrUnclearRequirements":[""],"contradictionsIdentified":[""],"finalAssessment":"","confidenceLevel":"High|Medium|Low","confidencePercent":75,"confidenceReasoning":"","recommendedResolution":""}}. Provide all 7 turns (stage 1=judge Intro, 2=client_lawyer, 3=developer_lawyer, 4=judge Evidence Examination, 5=developer_lawyer Rebuttal, 6=judge Bench Question, 7=judge Final Verdict).`;

  const userPrompt = `Case: ${input.caseMeta.caseTitle}\nProject: ${input.caseMeta.projectTitle}\nClient: ${input.caseMeta.clientName}\nDeveloper: ${input.caseMeta.developerName}\nDisputed feature: ${input.caseMeta.disputedFeature}\nClaim: ${input.caseMeta.claimSummary || 'Not specified'}\n\nAdmitted Project Evidence:\n${evidenceText}${answersText}`;

  try {
    let rawJson = '';
    if (input.provider === 'openai' && process.env.OPENAI_API_KEY) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      rawJson = data.choices?.[0]?.message?.content ?? '';
    } else if (input.provider === 'gemini' && process.env.GEMINI_API_KEY) {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY.trim())}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else if (input.provider === 'anthropic' && process.env.ANTHROPIC_API_KEY) {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY.trim(),
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-haiku-latest',
          max_tokens: 2048,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as { content?: Array<{ text?: string }> };
      rawJson = data.content?.[0]?.text ?? '';
    }

    if (!rawJson) return null;
    const cleaned = rawJson.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      turns?: Array<{
        stage?: number;
        headline?: string;
        statement?: string;
        citedEvidenceIds?: string[];
        questionPrompt?: string;
      }>;
      verdict?: Partial<CourtroomVerdict>;
    };

    if (!Array.isArray(parsed.turns) || parsed.turns.length < 7 || !parsed.verdict?.outcome) {
      return null;
    }

    const stageMeta: Record<number, { title: string; role: CourtroomTurn['speakerRole']; speaker: string }> = {
      1: { title: 'Case Introduction', role: 'judge', speaker: 'Hon. Neutral Bench (BriefReady Scope Assessor)' },
      2: { title: "Client's Argument", role: 'client_lawyer', speaker: 'Counsel for Client' },
      3: { title: "Developer's Defence", role: 'developer_lawyer', speaker: 'Counsel for Developer' },
      4: { title: 'Evidence Examination', role: 'judge', speaker: 'Hon. Neutral Bench (BriefReady Scope Assessor)' },
      5: { title: 'Cross-Examination & Rebuttal', role: 'developer_lawyer', speaker: 'Opposing Counsel Rebuttal' },
      6: { title: "Judge's Bench Questions", role: 'judge', speaker: 'Hon. Neutral Bench (BriefReady Scope Assessor)' },
      7: { title: 'Final Verdict Delivered', role: 'judge', speaker: 'Hon. Neutral Bench (BriefReady Scope Assessor)' },
    };

    const now = new Date().toISOString();
    const turns: CourtroomTurn[] = [1, 2, 3, 4, 5, 6, 7].map((stageNum) => {
      const found = parsed.turns!.find((t) => Number(t.stage) === stageNum) ?? parsed.turns![stageNum - 1];
      const meta = stageMeta[stageNum];
      const cited = Array.isArray(found?.citedEvidenceIds)
        ? found.citedEvidenceIds.filter((id) => validIds.has(String(id)))
        : [];
      return {
        id: `trn-${stageNum}`,
        stage: stageNum as CourtroomTurn['stage'],
        stageTitle: meta.title,
        speakerRole: meta.role,
        speakerName: meta.speaker,
        headline: String(found?.headline || meta.title).slice(0, 200),
        statement: String(found?.statement || '').slice(0, 3000),
        citedEvidenceIds: cited,
        questionPrompt: found?.questionPrompt ? String(found.questionPrompt).slice(0, 400) : undefined,
        timestamp: now,
      };
    });

    const outcome = VALID_VERDICTS.includes(parsed.verdict.outcome as CourtroomVerdictOutcome)
      ? (parsed.verdict.outcome as CourtroomVerdictOutcome)
      : 'Insufficient evidence to reach a conclusion.';
    const confidenceLevel =
      parsed.verdict.confidenceLevel === 'High' ||
      parsed.verdict.confidenceLevel === 'Medium' ||
      parsed.verdict.confidenceLevel === 'Low'
        ? parsed.verdict.confidenceLevel
        : 'Medium';

    const verdict: CourtroomVerdict = {
      outcome,
      summaryOfDispute: String(parsed.verdict.summaryOfDispute || `Dispute over "${input.caseMeta.disputedFeature}"`),
      clientStrongestArguments: Array.isArray(parsed.verdict.clientStrongestArguments)
        ? parsed.verdict.clientStrongestArguments.map(String).slice(0, 5)
        : [],
      developerStrongestArguments: Array.isArray(parsed.verdict.developerStrongestArguments)
        ? parsed.verdict.developerStrongestArguments.map(String).slice(0, 5)
        : [],
      supportingEvidenceClient: Array.isArray(parsed.verdict.supportingEvidenceClient)
        ? parsed.verdict.supportingEvidenceClient.map(String).slice(0, 6)
        : [],
      supportingEvidenceDeveloper: Array.isArray(parsed.verdict.supportingEvidenceDeveloper)
        ? parsed.verdict.supportingEvidenceDeveloper.map(String).slice(0, 6)
        : [],
      missingOrUnclearRequirements: Array.isArray(parsed.verdict.missingOrUnclearRequirements)
        ? parsed.verdict.missingOrUnclearRequirements.map(String).slice(0, 6)
        : [],
      contradictionsIdentified: Array.isArray(parsed.verdict.contradictionsIdentified)
        ? parsed.verdict.contradictionsIdentified.map(String).slice(0, 6)
        : [],
      finalAssessment: String(parsed.verdict.finalAssessment || ''),
      confidenceLevel,
      confidencePercent: Math.max(15, Math.min(98, Number(parsed.verdict.confidencePercent) || 72)),
      confidenceReasoning: String(parsed.verdict.confidenceReasoning || ''),
      recommendedResolution: String(parsed.verdict.recommendedResolution || ''),
      disclaimer:
        'Simulated project-scope assessment grounded in BriefReady records — not legal advice or a binding legal judgment.',
    };

    return { turns, verdict };
  } catch {
    return null;
  }
}

export async function runCourtroomSimulation(input: {
  brief: BriefRecord;
  emails: EmailRecord[];
  approvals: ApprovalRecord[];
  caseMeta: {
    caseTitle: string;
    projectTitle: string;
    clientName: string;
    developerName: string;
    disputedFeature: string;
    claimSummary: string;
  };
  supportingDocs: Array<{ id: string; title: string; content: string; addedAt: string }>;
  benchAnswers?: Array<{ question: string; answer: string; answeredAt: string }>;
}): Promise<{
  aiMode: CourtroomCaseRecord['aiMode'];
  aiNotice: string;
  evidence: CourtroomEvidenceItem[];
  turns: CourtroomTurn[];
  verdict: CourtroomVerdict;
}> {
  const evidence = gatherProjectEvidence({
    brief: input.brief,
    emails: input.emails,
    approvals: input.approvals,
    supportingDocs: input.supportingDocs,
    disputedFeature: input.caseMeta.disputedFeature,
  });

  const provider = detectAiProvider();
  const benchAnswers = input.benchAnswers ?? [];

  if (provider) {
    const aiResult = await tryExternalAiEnhancement({
      provider,
      caseMeta: input.caseMeta,
      evidence,
      benchAnswers,
    });
    if (aiResult) {
      return {
        aiMode: provider,
        aiNotice: `Analyzed with backend ${provider.toUpperCase()} model strictly grounded in ${evidence.length} project evidence records.`,
        evidence,
        turns: aiResult.turns,
        verdict: aiResult.verdict,
      };
    }
  }

  const deterministic = evaluateEvidenceDeterministic(input.caseMeta, evidence, benchAnswers);
  return {
    aiMode: 'evidence-engine',
    aiNotice: provider
      ? 'External AI provider did not respond cleanly — fell back to BriefReady deterministic evidence-trace simulation grounded strictly in your saved project records.'
      : 'No external AI API key is configured on this server — running BriefReady deterministic evidence-trace simulation grounded strictly in your saved project records.',
    evidence,
    turns: deterministic.turns,
    verdict: deterministic.verdict,
  };
}
