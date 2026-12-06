import type {
  ConfirmedRequirement,
  DependencyStatus,
  MissingDecision,
  RequirementDependency,
  UnclearRequirement,
} from '../types';

interface DependencyContext {
  confirmed: ConfirmedRequirement[];
  unclear: UnclearRequirement[];
  missing: MissingDecision[];
  rawText: string;
}

interface DependencyRule {
  id: string;
  trigger: RegExp;
  sourceLabel: string | ((matchedTitle: string) => string);
  dependsOn: string;
  reason: string;
  severity: 'blocking' | 'recommended';
  satisfiedBy: RegExp;
  unclearBy?: RegExp;
  suggestedQuestion: string;
}

const DEPENDENCY_RULES: DependencyRule[] = [
  {
    id: 'dep-checkout-payment',
    trigger: /\b(?:shopping\s+cart|cart|checkout|e-?commerce|online\s+store)\b/i,
    sourceLabel: (m) => m || 'Shopping cart & checkout',
    dependsOn: 'Specific payment gateway & pricing/tax rules',
    reason: 'Checkout flows cannot be built cleanly without knowing the payment provider, currency, and tax/shipping rules.',
    severity: 'blocking',
    satisfiedBy: /\b(?:stripe|paypal|razorpay|square|shopify\s+payments|apple\s+pay|upi|cash\s+on\s+delivery)\b/i,
    unclearBy: /\bpayment\s+integration\b|\bpayment\s+gateway\b/i,
    suggestedQuestion: 'Which specific payment provider (e.g., Stripe, PayPal, Razorpay), currency, and shipping/tax rules should checkout support?',
  },
  {
    id: 'dep-payment-compliance',
    trigger: /\b(?:payment|stripe|paypal|razorpay|square|checkout)\b/i,
    sourceLabel: 'Payment integration',
    dependsOn: 'Merchant account access, SSL/hosting & refund terms',
    reason: 'Live payment testing and production launch require merchant API credentials, HTTPS hosting, and refund policy details.',
    severity: 'blocking',
    satisfiedBy: /\b(?:vercel|netlify|aws|cloudflare|ssl|merchant\s+account|stripe\s+keys?|sandbox)\b/i,
    suggestedQuestion: 'Do you already have an active merchant account, and where will the site be hosted for HTTPS/webhook setup?',
  },
  {
    id: 'dep-auth-security',
    trigger: /\b(?:user\s+login|login|authentication|sign\s*up|accounts?|client\s+portal|customer\s+portal)\b/i,
    sourceLabel: (m) => m || 'User accounts & login',
    dependsOn: 'Password reset emails, user roles & privacy terms',
    reason: 'Authentication requires transactional email delivery for verification/password resets, role permissions, and a privacy policy.',
    severity: 'blocking',
    satisfiedBy: /\b(?:roles?|permissions?|oauth|google\s+login|magic\s+link|resend|smtp|privacy\s+policy)\b/i,
    suggestedQuestion: 'What user roles/permissions are needed, and how should users sign in and reset passwords?',
  },
  {
    id: 'dep-products-assets',
    trigger: /\b(?:product\s+pages?|catalogue|catalog|e-?commerce|online\s+store)\b/i,
    sourceLabel: 'Product pages & catalogue',
    dependsOn: 'Product copy, photography & variant counts',
    reason: 'Storefront layout and filters depend on SKU count, variant attributes (size/color), and who supplies product assets.',
    severity: 'blocking',
    satisfiedBy: /\b\d+\s+products?\b|\b(?:i|we|our\s+team)\s+(?:will\s+)?(?:provide|supply|send)\s+(?:all\s+)?(?:the\s+)?(?:product\s+)?(?:photos|images|descriptions|copy)\b/i,
    suggestedQuestion: 'Roughly how many products/categories are launching in v1, and who will provide the product photos and descriptions?',
  },
  {
    id: 'dep-booking-calendar',
    trigger: /\b(?:booking|appointment|scheduling|calendar|reservation)\b/i,
    sourceLabel: 'Booking & scheduling',
    dependsOn: 'Availability hours, timezones & cancellation policy',
    reason: 'Booking flows break in production unless business hours, buffer times, timezone handling, and cancellation rules are defined.',
    severity: 'blocking',
    satisfiedBy: /\b(?:timezone|calendly|google\s+calendar|cancellation|business\s+hours)\b/i,
    suggestedQuestion: 'Which calendar system, timezone behavior, and cancellation window should the booking flow follow?',
  },
  {
    id: 'dep-cms-editorial',
    trigger: /\b(?:blog|cms|content\s+management|admin\s+dashboard|dashboard)\b/i,
    sourceLabel: (m) => m || 'CMS / Dashboard',
    dependsOn: 'Editor workflow, data ownership & seed content',
    reason: 'Admin/CMS views depend on which fields need editing by your team and whether initial content or sample metrics exist.',
    severity: 'recommended',
    satisfiedBy: /\b(?:sanity|contentful|strapi|wordpress|we\s+will\s+provide\s+content|admin\s+roles?)\b/i,
    suggestedQuestion: 'Which sections should your team be able to edit on their own, and who will load the initial content?',
  },
  {
    id: 'dep-multilang-copy',
    trigger: /\b(?:multi-?language|multilingual|localization|translations?|spanish|french|german|arabic)\b/i,
    sourceLabel: 'Multi-language support',
    dependsOn: 'Target locales list & translated copy owner',
    reason: 'Each extra language multiplies UI QA and requires verified translations rather than placeholder text.',
    severity: 'blocking',
    satisfiedBy: /\b(?:we\s+will\s+provide\s+translations?|locales?\s*:|english\s+and\s+[a-z]+)\b/i,
    suggestedQuestion: 'Which exact languages are needed for launch, and will your team supply the translated copy?',
  },
  {
    id: 'dep-analytics-privacy',
    trigger: /\b(?:analytics|tracking|pixel|google\s+analytics|ga4|seo)\b/i,
    sourceLabel: 'Analytics & tracking',
    dependsOn: 'Cookie consent preference & property access',
    reason: 'Installing tracking scripts typically requires your analytics property ID and cookie consent guidance for compliance.',
    severity: 'recommended',
    satisfiedBy: /\b(?:cookie\s+consent|ga4\s+id|measurement\s+id|gdpr)\b/i,
    suggestedQuestion: 'Do you already have an analytics property ID and cookie banner requirement for your target region?',
  },
  {
    id: 'dep-api-credentials',
    trigger: /\b(?:api\s+integration|crm|hubspot|salesforce|webhook|zapier|third-?party\s+integration)\b/i,
    sourceLabel: 'External API / CRM integration',
    dependsOn: 'Sandbox credentials, docs & rate-limit details',
    reason: 'External integrations cannot be estimated accurately or verified without sandbox API keys and schema documentation.',
    severity: 'blocking',
    satisfiedBy: /\b(?:api\s+key|sandbox|documentation|credentials\s+ready)\b/i,
    suggestedQuestion: 'Can you share the API documentation and sandbox/test account access for the external integration?',
  },
  {
    id: 'dep-brand-visual',
    trigger: /\b(?:mobile-?friendly|responsive|custom\s+design|redesign|ui\/ux)\b/i,
    sourceLabel: 'Visual & responsive UI',
    dependsOn: 'Logo, brand colors & typography assets',
    reason: 'Responsive layouts and visual styling depend on final brand marks, palette, and reference direction.',
    severity: 'recommended',
    satisfiedBy: /\b(?:brand\s+colors|style\s+guide|figma|logo\s+(?:attached|ready|sent))\b/i,
    unclearBy: /\blogo\s+later\b|\bmoder?n\b|\bnice\s+design\b/i,
    suggestedQuestion: 'When will your final logo, brand colors, and visual references be ready to share?',
  },
];

function resolveStatus(rule: DependencyRule, ctx: DependencyContext): DependencyStatus {
  const combinedConfirmed = `${ctx.rawText}\n${ctx.confirmed.map((c) => `${c.title} ${c.quote}`).join('\n')}`;
  if (rule.satisfiedBy.test(combinedConfirmed)) {
    return 'satisfied';
  }
  const unclearText = ctx.unclear.map((u) => u.phrase).join('\n');
  if (rule.unclearBy && (rule.unclearBy.test(ctx.rawText) || rule.unclearBy.test(unclearText))) {
    return 'unclear';
  }
  // If user already resolved or removed matching missing topics manually, don't double-flag if text covers it
  return 'missing';
}

/**
 * Identifies downstream technical, asset, compliance, and scope dependencies
 * implied by the client's stated requirements without inventing scope.
 */
export function detectRequirementDependencies(
  confirmed: ConfirmedRequirement[],
  unclear: UnclearRequirement[] = [],
  missing: MissingDecision[] = [],
  rawText = '',
): RequirementDependency[] {
  const ctx: DependencyContext = { confirmed, unclear, missing, rawText };
  const corpus = [
    rawText,
    ...confirmed.map((c) => `${c.title} ${c.quote}`),
    ...unclear.map((u) => u.phrase),
  ].join('\n');

  const detected: RequirementDependency[] = [];
  const seenPairs = new Set<string>();

  for (const rule of DEPENDENCY_RULES) {
    const matchedConfirmed = confirmed.find(
      (c) => rule.trigger.test(c.title) || rule.trigger.test(c.quote),
    );
    const hasSignal = Boolean(matchedConfirmed) || rule.trigger.test(corpus);
    if (!hasSignal) continue;

    const sourceRequirement =
      typeof rule.sourceLabel === 'function'
        ? rule.sourceLabel(matchedConfirmed?.title ?? '')
        : rule.sourceLabel;
    const dedupeKey = `${sourceRequirement.toLowerCase()}::${rule.dependsOn.toLowerCase()}`;
    if (seenPairs.has(dedupeKey)) continue;
    seenPairs.add(dedupeKey);

    const status = resolveStatus(rule, ctx);
    detected.push({
      id: `${rule.id}-${detected.length + 1}`,
      sourceRequirement,
      dependsOn: rule.dependsOn,
      reason: rule.reason,
      status,
      severity: status === 'satisfied' ? 'recommended' : rule.severity,
      suggestedQuestion: status === 'satisfied' ? undefined : rule.suggestedQuestion,
    });
  }

  return detected.sort((a, b) => {
    const rank = { missing: 0, unclear: 1, satisfied: 2 } as const;
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (a.severity !== b.severity) return a.severity === 'blocking' ? -1 : 1;
    return 0;
  });
}
