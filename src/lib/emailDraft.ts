import type { AnalysisResult, ConfirmedRequirement } from '../types';

export type EmailTone =
  | 'professional'
  | 'friendly'
  | 'concise'
  | 'formal'
  | 'conversational'
  | 'freelancer';

export type EmailLength = 'short' | 'balanced' | 'detailed';

export const TONES: { id: EmailTone; label: string; description: string }[] = [
  { id: 'professional', label: 'Professional', description: 'Polished, warm, and businesslike.' },
  { id: 'friendly', label: 'Friendly', description: 'Approachable with a little personality.' },
  { id: 'concise', label: 'Concise', description: 'Straight to the questions.' },
  { id: 'formal', label: 'Formal', description: 'Respectful and structured.' },
  { id: 'conversational', label: 'Conversational', description: 'Reads like a normal chat.' },
  { id: 'freelancer', label: 'Freelancer Casual', description: 'Relaxed and human.' },
];

export const LENGTHS: { id: EmailLength; label: string; description: string }[] = [
  { id: 'short', label: 'Short', description: 'Up to 4 questions.' },
  { id: 'balanced', label: 'Balanced', description: 'Up to 6 questions.' },
  { id: 'detailed', label: 'Detailed', description: 'Every open decision.' },
];

interface GenerateOptions {
  tone: EmailTone;
  length: EmailLength;
  clientName?: string;
  senderName?: string;
  projectTitle?: string;
}

const INTROS: Record<EmailTone, (client: string) => string> = {
  professional: (client) =>
    `Hi ${client},\n\nThank you for sharing your project requirements. I'm excited to learn more about the project.`,
  friendly: (client) =>
    `Hi ${client},\n\nThanks so much for sending this over — the project sounds great, and I'd love to make sure we're on exactly the same page before we start.`,
  concise: (client) => `Hi ${client},\n\nThanks for the brief. A few quick questions before I scope this properly:`,
  formal: (client) =>
    `Dear ${client},\n\nThank you for your recent enquiry. Before I prepare the project documentation, I would be grateful if you could clarify the following points.`,
  conversational: (client) =>
    `Hi ${client},\n\nThanks for the details! Before I start putting the plan together, I just want to check a few things with you so we don't end up guessing.`,
  freelancer: (client) =>
    `Hey ${client},\n\nThanks for reaching out — this looks like a fun one. Before I block out time for it, a handful of quick questions so we're aligned from day one.`,
};

const CLOSINGS: Record<EmailTone, string> = {
  professional:
    'Once these details are confirmed, I can prepare a more accurate project brief and timeline.',
  friendly:
    'Once I have these answers I can put together a proper brief and a realistic timeline — no guesswork involved.',
  concise: 'Once these are clear, I can send the brief and a timeline.',
  formal:
    'Upon receipt of these clarifications, I will finalise the project brief and confirm the delivery schedule.',
  conversational:
    'Once I hear back, I can turn this into a proper brief and timeline. Thanks!',
  freelancer:
    'Send these over when you get a chance and I’ll get the brief and timeline locked in.',
};

const SIGN_OFFS: Record<EmailTone, string> = {
  professional: 'Best regards,',
  friendly: 'Warmly,',
  concise: 'Thanks,',
  formal: 'Yours sincerely,',
  conversational: 'Cheers,',
  freelancer: 'Thanks a ton,',
};

function displayName(name?: string): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : 'there';
}

function projectNoun(analysis: AnalysisResult, projectTitle?: string): string {
  if (projectTitle?.trim()) {
    return projectTitle
      .trim()
      .replace(/^the\s+/i, '')
      .replace(/\s+project$/i, '');
  }
  const pageReq = analysis.confirmed.find((c) => c.category === 'Pages');
  const raw = pageReq?.title ?? 'Project';
  if (/website/i.test(raw)) return 'Website';
  if (/e-?commerce/i.test(raw)) return 'E-commerce Website';
  if (/portal/i.test(raw)) return 'Client Portal';
  if (/mobile|ios|android/i.test(raw)) return 'Mobile App';
  if (/saas|web app|web application/i.test(raw)) return 'Web Application';
  if (/landing page/i.test(raw)) return 'Landing Page';
  if (/portfolio/i.test(raw)) return 'Portfolio Website';
  return raw.replace(/\s*\(.*\)$/, '');
}

function acknowledgement(confirmed: ConfirmedRequirement[]): string[] {
  const sorted = [...confirmed].sort((a, b) => {
    const aReply = a.id.startsWith('conf-reply-') ? 0 : 1;
    const bReply = b.id.startsWith('conf-reply-') ? 0 : 1;
    return aReply - bReply;
  });
  return sorted
    .filter((c) => !c.title.toLowerCase().startsWith('business context'))
    .map((c) => c.title.replace(/\s*\(.*\)$/, '').toLowerCase())
    .filter((value, index, all) => all.indexOf(value) === index)
    .slice(0, 5);
}

function joinList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function generateEmailDraft(
  analysis: AnalysisResult,
  { tone, length, clientName, senderName, projectTitle }: GenerateOptions,
): { subject: string; body: string } {
  const noun = projectNoun(analysis, projectTitle);
  const client = displayName(clientName);
  const limit = length === 'short' ? 4 : length === 'balanced' ? 6 : 9;
  const questions = analysis.questions.slice(0, limit);
  const understand = acknowledgement(analysis.confirmed);
  const hasReplyApplied = analysis.originalRequest.includes('--- Client reply ---');

  const subject =
    questions.length === 0
      ? `Scope confirmed — ${noun} project brief`
      : hasReplyApplied
        ? `Follow-up questions — ${noun} project`
        : tone === 'formal'
          ? `Clarifications required — ${noun} project`
          : tone === 'concise'
            ? `Quick questions — ${noun} project`
            : `A Few Quick Questions About Your ${noun} Project`;

  const lines: string[] = [INTROS[tone](client), ''];

  if (understand.length > 0) {
    if (questions.length === 0) {
      lines.push(
        `Thank you for confirming the details. From your messages, we have agreed on ${joinList(understand)}, and I have updated your project brief with everything confirmed.`,
      );
    } else if (tone === 'formal') {
      lines.push(
        `From your message, I understand the project includes ${joinList(understand)}. Please correct me if I have misread any of that.`,
      );
    } else if (tone === 'concise') {
      lines.push(`From your message I have ${joinList(understand)} noted as confirmed.`);
    } else {
      lines.push(
        `From your request, I understand that you need ${joinList(understand)}. I've treated only those as confirmed — everything else below is still open.`,
      );
    }
    lines.push('');
  }

  if (questions.length > 0) {
    lines.push(
      tone === 'professional'
        ? "Before we finalize the scope, I'd love to clarify a few details:"
        : tone === 'formal'
          ? 'I would appreciate clarification on the following points:'
          : tone === 'concise'
            ? 'Could you clarify:'
            : tone === 'freelancer'
              ? 'A few things I need from you:'
              : 'A few things I want to get clear before we start:',
    );
    lines.push('');
    questions.forEach((question, index) => {
      lines.push(`${index + 1}. ${question.question}`);
    });
    lines.push('');
  }

  if (questions.length > 0 && length !== 'short') {
    lines.push(
      tone === 'formal'
        ? 'I have deliberately not assumed answers to these points, as they materially affect scope and cost.'
        : 'I have not assumed answers to any of these yet, since each one changes the scope and timeline.',
    );
    lines.push('');
  }

  lines.push(
    questions.length === 0
      ? 'Please review the updated brief attached below and let me know if you are happy for us to begin.'
      : CLOSINGS[tone],
    '',
    SIGN_OFFS[tone],
    senderName?.trim() || '[Your Name]',
  );

  return { subject, body: lines.join('\n') };
}

export function analysisSummaryForEmail(analysis: AnalysisResult): string {
  const confirmed = analysis.confirmed
    .filter((c) => c.category !== 'Responsibilities')
    .slice(0, 8)
    .map((c) => `- ${c.title} — "${c.quote}"`)
    .join('\n');
  const open = [...analysis.unclear.map((u) => u.phrase), ...analysis.missing.map((m) => m.topic)]
    .slice(0, 8)
    .map((item) => `- ${item}`)
    .join('\n');
  return `Confirmed\n${confirmed || 'None'}\n\nOpen\n${open || 'None'}`;
}
