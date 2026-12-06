import type {
  AnalysisProvider,
  AnalysisResult,
  ConfirmedRequirement,
  MissingDecision,
  RequirementCategory,
  UnclearRequirement,
  VagueWordMatch,
} from '../types';
import {
  checkInputSufficiency,
  findAllExactSpans,
  findExactSpan,
  validateConfirmedRequirements,
} from './classifier';
import {
  generateBriefSections,
  generateDeliverables,
} from './briefGenerator';
import { generateClientQuestions } from './questionGenerator';
import { detectRequirementDependencies } from './dependencyDetector';

interface ConfirmedRule {
  id: string;
  pattern: RegExp;
  title: string | ((match: string) => string);
  category: RequirementCategory;
}

interface UnclearRule {
  id: string;
  pattern: RegExp;
  whyUnclear: string;
  clarificationNeeded: string;
}

interface VagueWordRule {
  id: string;
  term: string;
  pattern: RegExp;
  whyAmbiguous: string;
  suggestedQuestion: string;
}

const CONFIRMED_RULES: ConfirmedRule[] = [
  // Project type / core platform
  {
    id: 'ecommerce-site',
    pattern: /\be-?commerce\s+(?:web)?site\b|\bonline\s+store\b|\be-?commerce\s+store\b/i,
    title: 'E-commerce website',
    category: 'Pages',
  },
  {
    id: 'saas-app',
    pattern: /\bsaas\s+(?:app|application|platform|web\s*app)\b|\bweb\s+application\b|\bweb\s+app\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Pages',
  },
  {
    id: 'client-portal',
    pattern: /\bclient\s+portal\b|\bcustomer\s+portal\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Pages',
  },
  {
    id: 'landing-page',
    pattern: /\blanding\s+page\b/i,
    title: 'Landing page',
    category: 'Pages',
  },
  {
    id: 'portfolio-site',
    pattern: /\bportfolio\s+(?:web)?site\b/i,
    title: 'Portfolio website',
    category: 'Pages',
  },
  {
    id: 'mobile-app',
    pattern: /\b(?:ios|android|mobile)\s+app(?:lication)?\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Pages',
  },
  {
    id: 'generic-website',
    pattern: /\bwebsite\b|\bweb\s+site\b/i,
    title: 'Website',
    category: 'Pages',
  },

  // Explicit page counts & named pages
  {
    id: 'explicit-page-count',
    pattern: /\b\d+\s+(?:custom\s+)?(?:pages|screens|views)\b/i,
    title: (m) => `Page count: ${m}`,
    category: 'Pages',
  },
  {
    id: 'product-pages',
    pattern: /\bproduct\s+pages?\b/i,
    title: 'Product pages',
    category: 'Pages',
  },
  {
    id: 'home-page',
    pattern: /\bhome\s*page\b/i,
    title: 'Home page',
    category: 'Pages',
  },
  {
    id: 'about-page',
    pattern: /\babout(?:\s+us)?\s+page\b/i,
    title: 'About page',
    category: 'Pages',
  },
  {
    id: 'contact-page',
    pattern: /\bcontact(?:\s+us)?\s+page\b/i,
    title: 'Contact page',
    category: 'Pages',
  },
  {
    id: 'checkout-page',
    pattern: /\bcheckout\s+page\b/i,
    title: 'Checkout page',
    category: 'Pages',
  },

  // Business context / domain
  {
    id: 'clothing-brand',
    pattern: /\bclothing\s+brand\b|\bfashion\s+brand\b|\bapparel\s+brand\b/i,
    title: (m) => `Business context: ${capitalizeFirst(m)}`,
    category: 'Constraints',
  },

  // Explicit Features
  {
    id: 'shopping-cart',
    pattern: /\bshopping\s+cart\b|\bcart\s+functionality\b/i,
    title: 'Shopping cart',
    category: 'Features',
  },
  {
    id: 'payment-integration',
    pattern: /\bpayment\s+integration\b|\bpayment\s+gateway\b|\bonline\s+payments?\b|\bcheckout\s+payments?\b|\bstripe\b|\bpaypal\b/i,
    title: (m) =>
      /stripe|paypal/i.test(m)
        ? `Payment integration (${capitalizeFirst(m)})`
        : 'Payment integration',
    category: 'Features',
  },
  {
    id: 'user-auth',
    pattern: /\buser\s+login\b|\bauthentication\b|\bsign\s*(?:up|in)\b|\buser\s+accounts?\b/i,
    title: 'User login and authentication',
    category: 'Features',
  },
  {
    id: 'dashboard',
    pattern: /\b(?:admin\s+)?dashboard\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'invoice-download',
    pattern: /\bpdf\s+invoice\s+downloads?\b|\binvoice\s+downloads?\b|\binvoice\s+generation\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'search-filter',
    pattern: /\bsearch\s+(?:bar|functionality|filters?)\b|\bfiltering\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'booking-system',
    pattern: /\bbooking\s+system\b|\bappointment\s+scheduling\b|\bcalendar\s+booking\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'contact-form',
    pattern: /\bcontact\s+form\b|\blead\s+capture\s+form\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'blog-cms',
    pattern: /\bblog\b|\bcms\b|\bcontent\s+management\b/i,
    title: (m) =>
      m.toLowerCase() === 'cms' ? 'CMS integration' : capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'analytics',
    pattern: /\banalytics\b|\bgoogle\s+analytics\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Features',
  },
  {
    id: 'dark-mode',
    pattern: /\bdark\s+mode\b/i,
    title: 'Dark mode',
    category: 'Features',
  },
  {
    id: 'newsletter',
    pattern: /\bnewsletter\b|\bemail\s+subscription\b/i,
    title: 'Newsletter subscription',
    category: 'Features',
  },
  {
    id: 'multi-language',
    pattern: /\bmulti-?lingual\b|\bmulti-?language\b/i,
    title: 'Multi-language support',
    category: 'Features',
  },

  // Constraints & Technical preferences
  {
    id: 'mobile-friendly',
    pattern: /\bmobile-?friendly\b|\bmobile\s+responsive\b|\bresponsive\s+design\b/i,
    title: 'Mobile-friendly experience',
    category: 'Constraints',
  },
  {
    id: 'seo',
    pattern: /\bseo(?:-?friendly|\s+optimization)?\b/i,
    title: 'SEO requirement',
    category: 'Constraints',
  },
  {
    id: 'tech-stack',
    pattern: /\b(?:react|next\.?js|wordpress|shopify|webflow|woocommerce|tailwind)\b/i,
    title: (m) => `Platform / technology preference: ${m}`,
    category: 'Constraints',
  },

  // Responsibilities & Content
  {
    id: 'logo-later',
    pattern: /\b(?:i|we)\s+will\s+(?:share|send|provide)\s+the\s+logo(?:\s+later)?\b/i,
    title: 'Logo will be shared later by client',
    category: 'Responsibilities',
  },
  {
    id: 'brand-colors',
    pattern: /\b(?:our|my)\s+team\s+can\s+provide\s+brand\s+colors\b|\b(?:i|we)\s+(?:have|will\s+provide)\s+(?:the\s+)?brand\s+(?:colors|guidelines|assets)\b/i,
    title: (m) => capitalizeFirst(m),
    category: 'Content',
  },
  {
    id: 'client-provides-content',
    pattern: /\b(?:i|we)\s+(?:will\s+)?(?:provide|supply|have)\s+(?:all\s+)?(?:the\s+)?(?:text|copy|content|images|photos)\b/i,
    title: (m) => `Content responsibility: ${capitalizeFirst(m)}`,
    category: 'Content',
  },

  // Explicit Deadlines (only concrete dates/durations, never ASAP/quickly/soon)
  {
    id: 'explicit-deadline-date',
    pattern: /\bby\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?\b|\bby\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\bwithin\s+\d+\s+(?:days?|weeks?|months?)\b|\bin\s+\d+\s+(?:days?|weeks?|months?)\b/i,
    title: (m) => `Target deadline: ${m}`,
    category: 'Deadline',
  },

  // Explicit Budgets
  {
    id: 'explicit-budget',
    pattern: /\$\s?\d[\d,]*(?:\s*[-–to]+\s*\$?\d[\d,]*)?(?:k)?\b|\bbudget\s+(?:is|of)\s+\$?\d[\d,]*k?\b/i,
    title: (m) => `Stated budget: ${m}`,
    category: 'Budget',
  },
];

const UNCLEAR_RULES: UnclearRule[] = [
  {
    id: 'unclear-modern',
    pattern: /\bmodern\b/i,
    whyUnclear:
      'Design direction is not defined — "modern" can mean minimalist editorial, bold typography, dark SaaS, or brutalist layouts.',
    clarificationNeeded:
      'What visual style or reference websites represent the look you want?',
  },
  {
    id: 'unclear-nice-design',
    pattern: /\bnice\s+design\b/i,
    whyUnclear:
      'Visual expectations are subjective and vary widely between brands and audiences.',
    clarificationNeeded:
      'Could you share 2–3 reference sites or describe the brand mood and aesthetic you expect?',
  },
  {
    id: 'unclear-asap',
    pattern: /\basap\b|\bas\s+soon\s+as\s+possible\b/i,
    whyUnclear:
      'No exact deadline or target launch date is given; "ASAP" means different timeframes to different clients.',
    clarificationNeeded:
      'What is your exact target launch date or hard deadline?',
  },
  {
    id: 'unclear-quickly',
    pattern: /\bquickly\b|\bfast\b|\bsoon\b|\bright\s+away\b|\bnext\s+month\b/i,
    whyUnclear:
      'The timeframe is relative rather than anchored to a specific calendar date or milestone schedule.',
    clarificationNeeded:
      'What exact delivery date are you aiming for, and are there external events driving it?',
  },
  {
    id: 'unclear-payment',
    pattern: /\bpayment\s+integration\b|\bonline\s+payments?\b/i,
    whyUnclear:
      'Specific payment provider, supported currencies, payment methods, and tax/shipping rules are not defined.',
    clarificationNeeded:
      'Which payment gateway (e.g., Stripe, PayPal, Razorpay) and payment methods (cards, wallets, COD) are required?',
  },
  {
    id: 'unclear-nice-features',
    pattern: /\bsome\s+nice\s+features\b|\bnice\s+features\b|\bbasic\s+features\b|\bstandard\s+features\b/i,
    whyUnclear:
      'The client refers to features generically without naming the specific functionality to build.',
    clarificationNeeded:
      'Which specific features must be included in the initial build?',
  },
  {
    id: 'unclear-simple',
    pattern: /\bsimple\b/i,
    whyUnclear:
      '"Simple" could refer to minimal UI aesthetics, fewer pages, or reduced backend complexity.',
    clarificationNeeded:
      'Which parts of the project should be kept minimal, and what functionality is still essential?',
  },
  {
    id: 'unclear-user-friendly',
    pattern: /\buser-?friendly\b|\beasy\s+to\s+use\b/i,
    whyUnclear:
      'Usability depends on who the end users are and which workflows need to be optimized.',
    clarificationNeeded:
      'Who is the target user and which key tasks should feel effortless for them?',
  },
  {
    id: 'unclear-professional',
    pattern: /\bprofessional\b/i,
    whyUnclear:
      '"Professional" varies by industry — corporate, boutique studio, luxury retail, or tech startup.',
    clarificationNeeded:
      'What brand tone or industry benchmarks feel most appropriate for your audience?',
  },
  {
    id: 'unclear-affordable',
    pattern: /\baffordable\b|\bcheap\b|\bbudget-?friendly\b/i,
    whyUnclear:
      'No numeric budget range is stated; "affordable" is subjective.',
    clarificationNeeded:
      'What specific budget range are you targeting for this project?',
  },
  {
    id: 'unclear-logo-later',
    pattern: /\bshare\s+the\s+logo\s+later\b/i,
    whyUnclear:
      'No date is given for when the logo will arrive, which can delay visual styling and header/brand work.',
    clarificationNeeded:
      'When will the final logo files (and formats like SVG/PNG) be ready to share?',
  },
];

const VAGUE_WORD_RULES: VagueWordRule[] = [
  {
    id: 'vw-modern',
    term: 'Modern',
    pattern: /\bmodern\b/i,
    whyAmbiguous:
      'Can mean minimalist, editorial, glassmorphic, brutalist, or motion-heavy depending on taste.',
    suggestedQuestion:
      'What does "modern" look like to you — do you have 2–3 websites whose visual style you admire?',
  },
  {
    id: 'vw-nice-design',
    term: 'Nice design',
    pattern: /\bnice\s+design\b/i,
    whyAmbiguous:
      'Purely subjective; without visual references, expectations between designer and client often diverge.',
    suggestedQuestion:
      'Could you share a few design references or brands that represent the aesthetic you have in mind?',
  },
  {
    id: 'vw-simple',
    term: 'Simple',
    pattern: /\bsimple\b/i,
    whyAmbiguous:
      'May mean minimal visual layout, fewer pages, or limited technical functionality.',
    suggestedQuestion:
      'When you say "simple", do you mean a clean visual layout, a small number of pages, or a stripped-back feature set?',
  },
  {
    id: 'vw-user-friendly',
    term: 'User-friendly',
    pattern: /\buser-?friendly\b/i,
    whyAmbiguous:
      'Means different flows for first-time buyers, mobile shoppers, or returning power users.',
    suggestedQuestion:
      'Which user actions are most critical to make frictionless (e.g., navigation, filtering, checkout)?',
  },
  {
    id: 'vw-professional',
    term: 'Professional',
    pattern: /\bprofessional\b/i,
    whyAmbiguous:
      'Could imply conservative corporate design, high-fashion editorial, or sleek SaaS polish.',
    suggestedQuestion:
      'What impression should a first-time visitor have when they land on your site?',
  },
  {
    id: 'vw-fast',
    term: 'Fast',
    pattern: /\bfast\b/i,
    whyAmbiguous:
      'Could mean rapid project delivery timeline OR sub-second page load performance.',
    suggestedQuestion:
      'By "fast", are you referring to delivery turnaround time or site performance/loading speed?',
  },
  {
    id: 'vw-quickly',
    term: 'Quickly',
    pattern: /\bquickly\b/i,
    whyAmbiguous:
      'Does not specify whether delivery is expected in days, weeks, or by a fixed launch event.',
    suggestedQuestion:
      'What is the exact date or week you need the project delivered by?',
  },
  {
    id: 'vw-asap',
    term: 'ASAP',
    pattern: /\basap\b|\bas\s+soon\s+as\s+possible\b/i,
    whyAmbiguous:
      'Creates urgency without defining a concrete deadline or priority order for launch.',
    suggestedQuestion:
      'What is your target launch date, and what is the minimum scope needed if time is tight?',
  },
  {
    id: 'vw-affordable',
    term: 'Affordable',
    pattern: /\baffordable\b|\bbudget-?friendly\b/i,
    whyAmbiguous:
      'Price expectations vary significantly across freelancers, agencies, and project tiers.',
    suggestedQuestion:
      'What budget range do you have allocated for this build?',
  },
  {
    id: 'vw-attractive',
    term: 'Attractive',
    pattern: /\battractive\b/i,
    whyAmbiguous:
      'Subjective aesthetic term that depends heavily on typography, photography, and color palette.',
    suggestedQuestion:
      'What visual mood, color palette, or competitor websites do you find attractive?',
  },
  {
    id: 'vw-easy-to-use',
    term: 'Easy to use',
    pattern: /\beasy\s+to\s+use\b/i,
    whyAmbiguous:
      'Could apply to end-customers browsing OR your internal team managing content/orders.',
    suggestedQuestion:
      'Should the focus be on customer ease-of-use, admin management simplicity, or both?',
  },
  {
    id: 'vw-best-possible',
    term: 'Best possible',
    pattern: /\bbest\s+possible\b/i,
    whyAmbiguous:
      'Open-ended quality expectation with no measurable standard or scope boundary.',
    suggestedQuestion:
      'What specific outcomes or quality benchmarks matter most to you for this launch?',
  },
  {
    id: 'vw-nice-features',
    term: 'Nice features',
    pattern: /\b(?:some\s+)?nice\s+features\b/i,
    whyAmbiguous:
      'Leaves feature scope completely open, which often causes scope creep mid-project.',
    suggestedQuestion:
      'Which exact features do you want included in version 1 vs. saved for later?',
  },
];

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function createId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

export class LocalRuleBasedAnalyzer implements AnalysisProvider {
  public readonly name = 'BriefReady Local Rule Engine';

  public analyze(rawRequest: string): AnalysisResult {
    const id = `analysis-${Date.now()}`;
    const createdAt = new Date().toISOString();

    const sufficiency = checkInputSufficiency(rawRequest);
    if (!sufficiency.sufficient) {
      return {
        id,
        createdAt,
        originalRequest: rawRequest,
        isInsufficient: true,
        insufficientReason: sufficiency.reason,
        confirmed: [],
        unclear: [],
        missing: [],
        vagueWords: [],
        briefSections: generateBriefSections([], [], []),
        deliverables: [],
        pendingDeliverables: [],
        questions: [],
        clarityScore: 0,
      };
    }

    // 1. Extract Confirmed Requirements with exact spans
    const rawConfirmed: ConfirmedRequirement[] = [];
    const seenConfirmedTitles = new Set<string>();
    const hasEcommerce = /\be-?commerce\b|\bonline\s+store\b/i.test(rawRequest);

    for (const rule of CONFIRMED_RULES) {
      // Avoid redundant generic "Website" if we already captured "E-commerce website", "Portfolio website", etc.
      if (
        rule.id === 'generic-website' &&
        (hasEcommerce ||
          /\b(?:portfolio|saas|client\s+portal|landing\s+page)\b/i.test(rawRequest))
      ) {
        continue;
      }

      const span = findExactSpan(rawRequest, rule.pattern);
      if (!span) continue;

      const resolvedTitle =
        typeof rule.title === 'function' ? rule.title(span.quote) : rule.title;

      const dedupeKey = resolvedTitle.toLowerCase();
      if (seenConfirmedTitles.has(dedupeKey)) continue;
      seenConfirmedTitles.add(dedupeKey);

      rawConfirmed.push({
        id: createId('conf', rawConfirmed.length),
        title: resolvedTitle,
        category: rule.category,
        quote: span.quote,
        startIndex: span.startIndex,
        endIndex: span.endIndex,
      });
    }

    // Strict verification: every confirmed item must match exact substring in originalRequest
    const confirmed = validateConfirmedRequirements(rawRequest, rawConfirmed);

    // 2. Extract Unclear Requirements
    const unclear: UnclearRequirement[] = [];
    const seenUnclearPhrases = new Set<string>();

    for (const rule of UNCLEAR_RULES) {
      const span = findExactSpan(rawRequest, rule.pattern);
      if (!span) continue;

      const dedupeKey = span.quote.toLowerCase();
      if (seenUnclearPhrases.has(dedupeKey)) continue;
      seenUnclearPhrases.add(dedupeKey);

      unclear.push({
        id: createId('unc', unclear.length),
        phrase: span.quote,
        whyUnclear: rule.whyUnclear,
        clarificationNeeded: rule.clarificationNeeded,
        startIndex: span.startIndex,
        endIndex: span.endIndex,
        resolved: false,
      });
    }

    // 3. Detect Vague Words ("Words That Need a Conversation")
    const vagueWords: VagueWordMatch[] = [];
    const seenVagueSpans = new Set<string>();

    for (const rule of VAGUE_WORD_RULES) {
      const spans = findAllExactSpans(rawRequest, rule.pattern);
      for (const span of spans) {
        const spanKey = `${span.startIndex}-${span.endIndex}`;
        if (seenVagueSpans.has(spanKey)) continue;
        seenVagueSpans.add(spanKey);

        vagueWords.push({
          id: createId('vague', vagueWords.length),
          phrase: span.quote,
          matchedTerm: rule.term,
          whyAmbiguous: rule.whyAmbiguous,
          suggestedQuestion: rule.suggestedQuestion,
          startIndex: span.startIndex,
          endIndex: span.endIndex,
        });
      }
    }

    // 4. Identify Missing Decisions (things NOT mentioned at all)
    const missing = this.detectMissingDecisions(rawRequest, hasEcommerce);

    // 5. Generate Brief, Deliverables, Dependencies, and Prioritized Questions
    const dependencies = detectRequirementDependencies(confirmed, unclear, missing, rawRequest);
    const briefSections = generateBriefSections(confirmed, unclear, missing);
    const { deliverables, pendingDeliverables } = generateDeliverables(
      confirmed,
      unclear,
      missing
    );
    const questions = generateClientQuestions(unclear, missing, vagueWords);

    // 6. Compute Clarity Score (0 - 100) reflecting proportion of confirmed clarity vs gaps
    const penalty = unclear.length * 9 + missing.length * 8;
    const bonus = Math.min(confirmed.length * 7, 45);
    const clarityScore = Math.max(
      12,
      Math.min(96, Math.round(52 + bonus - penalty))
    );

    return {
      id,
      createdAt,
      originalRequest: rawRequest,
      isInsufficient: false,
      confirmed,
      unclear,
      missing,
      vagueWords,
      dependencies,
      briefSections,
      deliverables,
      pendingDeliverables,
      questions,
      clarityScore,
    };
  }

  private detectMissingDecisions(
    rawRequest: string,
    isEcommerce: boolean
  ): MissingDecision[] {
    const missing: MissingDecision[] = [];

    const hasPageCount = /\b\d+\s+(?:pages?|screens?|views?|products?)\b|\bcatalogue\s+size\b/i.test(
      rawRequest
    );
    if (!hasPageCount) {
      missing.push({
        id: createId('mis', missing.length),
        topic: isEcommerce
          ? 'Number of product pages or expected product catalogue size'
          : 'Number of pages or screens',
        category: 'Pages',
        description: isEcommerce
          ? 'No product count, category structure, or total page count was mentioned.'
          : 'The client has not specified how many pages or core screens are required.',
        impact:
          'Directly drives design effort, navigation architecture, and timeline.',
      });
    }

    const hasContentOwnership = /\b(?:i|we)\s+(?:will\s+)?(?:provide|write|supply|have)\s+(?:all\s+)?(?:the\s+)?(?:copy|text|content|descriptions|product\s+images|photos)\b|\bcontent\s+writing\b/i.test(
      rawRequest
    );
    if (!hasContentOwnership) {
      missing.push({
        id: createId('mis', missing.length),
        topic: isEcommerce
          ? 'Product descriptions and images responsibility'
          : 'Content and copywriting responsibility',
        category: 'Content',
        description: isEcommerce
          ? 'The request does not state who will supply product photos, descriptions, or store policies.'
          : 'The request does not clarify who will provide written copy, imagery, and media assets.',
        impact:
          'Missing client content is the #1 cause of launch delays.',
      });
    }

    const hasBudget = /\$\s?\d|\bbudget\b|\busd\b|\beur\b|\bgbp\b|\bpricing\b/i.test(
      rawRequest
    );
    if (!hasBudget) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Budget',
        category: 'Budget',
        description: 'No project budget, budget range, or commercial constraint is stated.',
        impact:
          'Prevents aligning technical architecture and custom vs. template effort with client investment.',
      });
    }

    const hasHosting = /\bhosting\b|\bdomain\b|\bdeploy(?:ment)?\b|\bvercel\b|\bnetlify\b|\baws\b|\bserver\b/i.test(
      rawRequest
    );
    if (!hasHosting) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Hosting and deployment responsibility',
        category: 'Hosting',
        description:
          'No mention of where the project will be hosted, domain setup, or who manages ongoing maintenance.',
        impact:
          'Unclear ownership at launch causes handoff friction and unexpected infrastructure fees.',
      });
    }

    const hasRevisions = /\brevision(?:s)?\b|\bfeedback\s+rounds?\b|\biterations?\b/i.test(
      rawRequest
    );
    if (!hasRevisions) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Revision expectations',
        category: 'Scope',
        description:
          'No revision limit or feedback round structure is defined in the request.',
        impact:
          'Without defined revision rounds, visual tweaks can expand scope indefinitely.',
      });
    }

    const hasAcceptance = /\bacceptance\s+criteria\b|\bsuccess\s+criteria\b|\bsign-?off\b|\bdefinition\s+of\s+done\b/i.test(
      rawRequest
    );
    if (!hasAcceptance) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Exact acceptance criteria',
        category: 'Acceptance',
        description:
          'No concrete definition of what makes the project complete and ready for final sign-off.',
        impact:
          'Essential for closing the project cleanly and avoiding subjective disputes at handoff.',
      });
    }

    const hasAudience = /\btarget\s+audience\b|\bcustomers?\s+(?:are|aged)\b|\bb2b\b|\bb2c\b|\bmillennials\b|\bgen\s*z\b/i.test(
      rawRequest
    );
    if (!hasAudience && !isEcommerce) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Target audience',
        category: 'Audience',
        description:
          'No description of the intended end users, buyers, or customer persona.',
        impact:
          'Shapes UX hierarchy, tone of voice, accessibility, and conversion flows.',
      });
    }

    const hasAnyTimelineWord = /\basap\b|\bquickly\b|\bsoon\b|\bdeadline\b|\blaunch\b|\bweek\b|\bmonth\b|\bby\s+/i.test(
      rawRequest
    );
    if (!hasAnyTimelineWord) {
      missing.push({
        id: createId('mis', missing.length),
        topic: 'Expected timeline or launch date',
        category: 'Deadline',
        description: 'No delivery timeframe or target launch date was mentioned.',
        impact: 'Needed to plan sprints, resource allocation, and feasibility.',
      });
    }

    return missing;
  }
}

export const defaultAnalyzer: AnalysisProvider = new LocalRuleBasedAnalyzer();

export function analyzeClientRequest(rawRequest: string): AnalysisResult {
  return defaultAnalyzer.analyze(rawRequest) as AnalysisResult;
}
