import type {
  AnalysisResult,
  ConfirmedRequirement,
  DeliverableItem,
  MissingDecision,
  RequirementCategory,
  UnclearRequirement,
} from '../types';
import { analyzeClientRequest } from './analyzer';
import { generateBriefSections, generateDeliverables } from './briefGenerator';
import { findExactSpan } from './classifier';
import { detectRequirementDependencies } from './dependencyDetector';
import { generateClientQuestions } from './questionGenerator';

export interface ReplyApplicationResult {
  analysis: AnalysisResult;
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
  addedConfirmed: ConfirmedRequirement[];
  resolvedUnclear: UnclearRequirement[];
  resolvedMissing: MissingDecision[];
  summary: string;
}

interface ReplyRule {
  pattern: RegExp;
  category: RequirementCategory;
  title: (quote: string) => string;
}

const DEADLINE_PATTERN =
  /\b(?:(?:by|before|on|until|around|target(?:ing)?|launch(?:ing)?)\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s*\d{4})?\b|\b(?:by|before|on)\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b(?:within|in|next)\s+(?:\d+|two|three|four|five|six|eight)\s+(?:days?|weeks?|months?)\b|\b(?:by\s+)?(?:the\s+)?end\s+of\s+(?:this|next)\s+(?:week|month)\b|\bnext\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b\d{4}-\d{2}-\d{2}\b/i;

const BUDGET_PATTERN =
  /(?:\$|€|£|₹|usd|eur|gbp|inr|rs\.?)\s?\d[\d,]*(?:\s*[-–to]+\s*(?:\$|€|£|₹|usd|eur|gbp|inr|rs\.?)?\s?\d[\d,]*)?(?:k)?\b|\b\d[\d,]*(?:\s*k)?\s*(?:usd|eur|gbp|inr|dollars?|bucks)\b|\b(?:budget|spend|price|cap|allocate|allocation)\s+(?:is|of|around|approx(?:imately)?|up\s+to)?\s*[$€£₹]?\s?\d[\d,]*k?\b|\b\d+k\s+budget\b/i;

const PAGE_COUNT_PATTERN =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s+(?:custom\s+)?(?:pages?|screens?|views?|sections?|products?|items?)\b/i;

const PAYMENT_PATTERN = /\b(?:stripe|paypal|razorpay|square|shopify\s+payments|apple\s+pay|upi|cod|cash\s+on\s+delivery)\b/i;

const HOSTING_PATTERN =
  /\b(?:host(?:ed|ing)?\s+(?:on|with|via)\s+[a-z0-9._-]+|vercel|netlify|aws|cloudflare|render|digitalocean|godaddy|namecheap|hostinger|cpanel|we\s+will\s+handle\s+hosting|you\s+handle\s+hosting|we\s+have\s+(?:a\s+)?domain|domain\s+is\s+ready)\b/i;

const REVISION_PATTERN =
  /\b(?:\d+|one|two|three|four|five)\s+(?:rounds?\s+of\s+revisions?|revision\s+rounds?|revisions?|iterations?|feedback\s+rounds?|rounds?)\b|\bunlimited\s+revisions?\b/i;

const CONTENT_PATTERN =
  /\b(?:i|we|our\s+team|you|your\s+team)\s+(?:will\s+|can\s+)?(?:provide|supply|write|handle|send|share|prepare|create|design)\s+(?:all\s+)?(?:the\s+)?(?:copy|text|content|descriptions|images|photos|photography|assets|logo|branding)\b|\b(?:copy|content|photos|logo)\s+(?:by|from)\s+(?:us|client|you)\b|\bno\s+logo\s+yet\b/i;

const DESIGN_REF_PATTERN =
  /\b(?:minimalist|minimal|editorial|brutalist|luxury|bold\s+typography|playful|clean\s+minimal|corporate|warm\s+palette|dark\s+mode|light\s+mode|clean\s+style)\b|https?:\/\/\S+|\breference\s+sites?\s*[:\-]?\s*[^.!?\n]+/i;

const ACCEPTANCE_PATTERN =
  /\b(?:acceptance\s+criteria|sign-?off|definition\s+of\s+done|approved\s+when|ready\s+when)\b[^.!?\n]*/i;

const AUDIENCE_PATTERN =
  /\b(?:target\s+audience|aimed\s+at|customers?\s+are)\s*[:\-]?\s*[^.!?\n]+|\b(?:b2b|b2c|young\s+professionals|enterprise\s+teams|small\s+businesses)\b/i;

const REPLY_RULES: ReplyRule[] = [
  {
    pattern: PAGE_COUNT_PATTERN,
    category: 'Pages',
    title: (q) => `Page count: ${q}`,
  },
  {
    pattern: PAYMENT_PATTERN,
    category: 'Features',
    title: (q) => `Payment gateway: ${q}`,
  },
  {
    pattern: DEADLINE_PATTERN,
    category: 'Deadline',
    title: (q) => `Target deadline: ${q}`,
  },
  {
    pattern: BUDGET_PATTERN,
    category: 'Budget',
    title: (q) => `Stated budget: ${q}`,
  },
  {
    pattern: HOSTING_PATTERN,
    category: 'Responsibilities',
    title: (q) => `Hosting & deployment: ${q}`,
  },
  {
    pattern: REVISION_PATTERN,
    category: 'Constraints',
    title: (q) => `Revision rounds: ${q}`,
  },
  {
    pattern: CONTENT_PATTERN,
    category: 'Content',
    title: (q) => `Content & assets: ${q}`,
  },
  {
    pattern: DESIGN_REF_PATTERN,
    category: 'Constraints',
    title: (q) => `Design direction: ${q}`,
  },
  {
    pattern: ACCEPTANCE_PATTERN,
    category: 'Constraints',
    title: (q) => `Acceptance criteria: ${q}`,
  },
  {
    pattern: AUDIENCE_PATTERN,
    category: 'Constraints',
    title: (q) => `Target audience: ${q}`,
  },
];

function isUnclearResolved(item: UnclearRequirement, reply: string): boolean {
  const phrase = item.phrase.toLowerCase();
  if (/asap|soon|quickly|fast|next month|right away/.test(phrase)) {
    return DEADLINE_PATTERN.test(reply);
  }
  if (/payment/.test(phrase)) {
    return PAYMENT_PATTERN.test(reply);
  }
  if (/modern|nice design|attractive/.test(phrase)) {
    return DESIGN_REF_PATTERN.test(reply);
  }
  if (/affordable|cheap|budget/.test(phrase)) {
    return BUDGET_PATTERN.test(reply);
  }
  if (/logo/.test(phrase)) {
    return (
      DEADLINE_PATTERN.test(reply) ||
      CONTENT_PATTERN.test(reply) ||
      /\blogo\b.*\b(?:ready|sent|send|share|attached|next\s+week|tomorrow|monday|tuesday|wednesday|thursday|friday|yet|you\s+design)\b/i.test(
        reply,
      )
    );
  }
  if (/feature|simple/.test(phrase)) {
    return PAGE_COUNT_PATTERN.test(reply) || /\b(?:cart|dashboard|blog|cms|search|booking|auth|login|dark\s+mode|analytics|contact\s+form)\b/i.test(reply);
  }
  if (/user-?friendly|easy\s+to\s+use|professional/.test(phrase)) {
    return AUDIENCE_PATTERN.test(reply) || DESIGN_REF_PATTERN.test(reply);
  }
  return false;
}

function isMissingResolved(item: MissingDecision, reply: string): boolean {
  const topic = `${item.category} ${item.topic}`.toLowerCase();
  if (/page|catalogue|screen/.test(topic)) {
    return PAGE_COUNT_PATTERN.test(reply) || (reply.match(/\b(?:home|about|contact|shop|product|cart|checkout|pricing|blog|faq)\b/gi)?.length ?? 0) >= 2;
  }
  if (/content|copy|description|image|photo/.test(topic)) {
    return CONTENT_PATTERN.test(reply);
  }
  if (/budget/.test(topic)) {
    return BUDGET_PATTERN.test(reply);
  }
  if (/hosting|deployment|domain/.test(topic)) {
    return HOSTING_PATTERN.test(reply);
  }
  if (/revision/.test(topic)) {
    return REVISION_PATTERN.test(reply);
  }
  if (/acceptance|sign-?off/.test(topic)) {
    return ACCEPTANCE_PATTERN.test(reply);
  }
  if (/audience/.test(topic)) {
    return AUDIENCE_PATTERN.test(reply);
  }
  if (/timeline|launch date|deadline/.test(topic)) {
    return DEADLINE_PATTERN.test(reply);
  }
  return false;
}

export function applyClientReply(
  current: AnalysisResult,
  replyText: string,
  existingDeliverables: DeliverableItem[] = [],
  existingPending: DeliverableItem[] = [],
): ReplyApplicationResult {
  const reply = replyText.trim();
  if (!reply) {
    return {
      analysis: current,
      deliverables: existingDeliverables,
      pendingDeliverables: existingPending,
      addedConfirmed: [],
      resolvedUnclear: [],
      resolvedMissing: [],
      summary: 'Paste the client reply before applying updates.',
    };
  }

  const separator = '\n\n--- Client reply ---\n';
  const replyOffset = current.originalRequest.length + separator.length;
  const nextOriginalRequest = `${current.originalRequest}${separator}${reply}`;

  const seenTitles = new Set(current.confirmed.map((item) => item.title.toLowerCase()));
  const seenQuotes = new Set(current.confirmed.map((item) => item.quote.toLowerCase()));
  const addedConfirmed: ConfirmedRequirement[] = [];

  const pushConfirmed = (title: string, category: RequirementCategory, quote: string, startIndex: number, endIndex: number) => {
    const cleanTitle = title.trim();
    const cleanQuote = quote.trim();
    if (!cleanTitle || !cleanQuote) return;
    if (seenTitles.has(cleanTitle.toLowerCase()) || seenQuotes.has(cleanQuote.toLowerCase())) return;
    seenTitles.add(cleanTitle.toLowerCase());
    seenQuotes.add(cleanQuote.toLowerCase());
    addedConfirmed.push({
      id: `conf-reply-${Date.now()}-${addedConfirmed.length + 1}`,
      title: cleanTitle,
      category,
      quote: cleanQuote,
      startIndex: replyOffset + startIndex,
      endIndex: replyOffset + endIndex,
    });
  };

  for (const rule of REPLY_RULES) {
    const span = findExactSpan(reply, rule.pattern);
    if (span) {
      pushConfirmed(rule.title(span.quote), rule.category, span.quote, span.startIndex, span.endIndex);
    }
  }

  // Also run the full local analyzer on sufficiently long replies to pick up any extra features/pages.
  const replyAnalysis = analyzeClientRequest(reply);
  if (!replyAnalysis.isInsufficient) {
    for (const item of replyAnalysis.confirmed) {
      pushConfirmed(item.title, item.category, item.quote, item.startIndex, item.endIndex);
    }
  }

  const resolvedUnclear: UnclearRequirement[] = [];
  const remainingUnclear: UnclearRequirement[] = [];
  for (const item of current.unclear) {
    if (isUnclearResolved(item, reply)) resolvedUnclear.push(item);
    else remainingUnclear.push(item);
  }

  const resolvedMissing: MissingDecision[] = [];
  const remainingMissing: MissingDecision[] = [];
  for (const item of current.missing) {
    if (isMissingResolved(item, reply)) resolvedMissing.push(item);
    else remainingMissing.push(item);
  }

  const resolvedPhrases = new Set(resolvedUnclear.map((u) => u.phrase.toLowerCase()));
  const remainingVagueWords = current.vagueWords.filter((vw) => {
    const phrase = vw.phrase.toLowerCase();
    if (resolvedPhrases.has(phrase)) return false;
    return !isUnclearResolved(
      {
        id: vw.id,
        phrase: vw.phrase,
        whyUnclear: vw.whyAmbiguous,
        clarificationNeeded: vw.suggestedQuestion,
        startIndex: vw.startIndex,
        endIndex: vw.endIndex,
        resolved: false,
      },
      reply,
    );
  });

  // Surface any new ambiguities introduced inside the client's reply itself
  const existingUnclearPhrases = new Set(remainingUnclear.map((u) => u.phrase.toLowerCase()));
  for (const item of replyAnalysis.unclear) {
    const key = item.phrase.toLowerCase();
    if (existingUnclearPhrases.has(key) || resolvedPhrases.has(key) || isUnclearResolved(item, reply)) continue;
    existingUnclearPhrases.add(key);
    remainingUnclear.push({
      ...item,
      id: `unc-reply-${Date.now()}-${remainingUnclear.length + 1}`,
      startIndex: replyOffset + item.startIndex,
      endIndex: replyOffset + item.endIndex,
    });
  }

  const existingVaguePhrases = new Set(remainingVagueWords.map((v) => v.phrase.toLowerCase()));
  for (const vw of replyAnalysis.vagueWords) {
    const key = vw.phrase.toLowerCase();
    if (existingVaguePhrases.has(key) || resolvedPhrases.has(key)) continue;
    existingVaguePhrases.add(key);
    remainingVagueWords.push({
      ...vw,
      id: `vag-reply-${Date.now()}-${remainingVagueWords.length + 1}`,
      startIndex: replyOffset + vw.startIndex,
      endIndex: replyOffset + vw.endIndex,
    });
  }

  const confirmed = [...current.confirmed, ...addedConfirmed];
  const briefSections = generateBriefSections(confirmed, remainingUnclear, remainingMissing);
  const { deliverables: generatedDeliverables, pendingDeliverables } = generateDeliverables(
    confirmed,
    remainingUnclear,
    remainingMissing,
  );
  const questions = generateClientQuestions(remainingUnclear, remainingMissing, remainingVagueWords);

  // Preserve checked state, status, and manual deliverables
  const existingByName = new Map(existingDeliverables.map((d) => [d.name.toLowerCase(), d]));
  const mergedDeliverables: DeliverableItem[] = generatedDeliverables.map((item) => {
    const prev = existingByName.get(item.name.toLowerCase());
    return prev ? { ...item, checked: prev.checked, status: prev.status } : item;
  });
  for (const manual of existingDeliverables.filter((d) => d.isManual)) {
    if (!mergedDeliverables.some((d) => d.name.toLowerCase() === manual.name.toLowerCase())) {
      mergedDeliverables.push(manual);
    }
  }

  const dependencies = detectRequirementDependencies(
    confirmed,
    remainingUnclear,
    remainingMissing,
    nextOriginalRequest,
  );
  const penalty = remainingUnclear.length * 9 + remainingMissing.length * 8;
  const bonus = Math.min(confirmed.length * 7, 45);
  const clarityScore = Math.max(12, Math.min(98, Math.round(52 + bonus - penalty)));

  const nextAnalysis: AnalysisResult = {
    ...current,
    originalRequest: nextOriginalRequest,
    confirmed,
    unclear: remainingUnclear,
    missing: remainingMissing,
    vagueWords: remainingVagueWords,
    dependencies,
    briefSections,
    deliverables: mergedDeliverables,
    pendingDeliverables,
    questions,
    clarityScore,
  };

  const resolvedCount = resolvedUnclear.length + resolvedMissing.length;
  let summary = '';
  if (resolvedCount > 0 || addedConfirmed.length > 0) {
    const parts: string[] = [];
    if (resolvedCount > 0) {
      parts.push(`Resolved ${resolvedCount} pending clarification${resolvedCount === 1 ? '' : 's'}`);
    }
    if (addedConfirmed.length > 0) {
      parts.push(`added ${addedConfirmed.length} confirmed requirement${addedConfirmed.length === 1 ? '' : 's'}`);
    }
    summary = `${parts.join(' and ')}. Clarity score is now ${clarityScore}/100.`;
  } else {
    summary = 'Reply recorded, though no open items matched automatically. You can review or clear items in Step 02 (Clarify).';
  }

  return {
    analysis: nextAnalysis,
    deliverables: mergedDeliverables,
    pendingDeliverables,
    addedConfirmed,
    resolvedUnclear,
    resolvedMissing,
    summary,
  };
}
