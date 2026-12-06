import type { AnalysisResult, BriefSection, ClientQuestion, DeliverableItem } from '../types';

export interface BriefRecord {
  id: string;
  title: string;
  originalRequest: string;
  analysis: AnalysisResult | null;
  briefSections: BriefSection[];
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
  questions: ClientQuestion[];
  status: 'draft' | 'in_review' | 'ready' | 'sent';
  createdAt: string;
  updatedAt: string;
}

export interface EmailRecord {
  id: string;
  briefId: string | null;
  projectTitle: string;
  from: string;
  to: string;
  cc: string;
  bcc: string;
  clientName: string;
  subject: string;
  body: string;
  tone: string;
  length: string;
  attachBrief: boolean;
  status: 'draft' | 'sent' | 'failed';
  sentAt: string | null;
  providerId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailStatus {
  configured: boolean;
  provider: 'resend' | 'smtp' | null;
  from: string | null;
  source?: 'user' | 'server' | null;
}

export interface EmailConfigView {
  active: EmailStatus;
  saved: {
    provider: 'resend' | 'smtp';
    from: string;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    hasSmtpPass: boolean;
    hasResendKey: boolean;
    updatedAt: string;
  } | null;
  serverFallback: {
    configured: boolean;
    provider: 'resend' | 'smtp' | null;
    from: string | null;
  };
}

export function formatEmailBriefAttachment(title: string, sections: BriefSection[]): string {
  const cleanTitle = title.trim();
  if (!cleanTitle || sections.length === 0) return '';
  return `\n\n---\nPROJECT BRIEF: ${cleanTitle}\n\n${sections
    .map((s) => `${s.title || 'Section'}\n${(s.items ?? []).map((i) => `- ${i}`).join('\n')}`)
    .join('\n\n')}`;
}

export function defaultBriefTitle(analysis: AnalysisResult): string {
  const page = analysis.confirmed.find((item) => item.category === 'Pages');
  if (!page) return 'New project';
  const base = page.title.replace(/\s*\(.*\)$/, '').trim();
  return /\bproject$/i.test(base) ? base : `${base} project`;
}

export function briefSavePayload(input: {
  title: string;
  originalRequest: string;
  analysis: AnalysisResult | null;
  briefSections: BriefSection[];
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
  questions: ClientQuestion[];
  status?: BriefRecord['status'];
}): Record<string, unknown> {
  return {
    title: input.title,
    originalRequest: input.originalRequest,
    analysis: input.analysis,
    briefSections: input.briefSections,
    deliverables: input.deliverables,
    pendingDeliverables: input.pendingDeliverables,
    questions: input.questions,
    status: input.status ?? (input.briefSections.some((section) => section.items.includes('To be confirmed')) ? 'in_review' : 'ready'),
  };
}

export const DEMO_BRIEF_KEY = 'briefready:demo-brief';

export function loadDemoBrief(): BriefRecord | null {
  try {
    const raw = localStorage.getItem(DEMO_BRIEF_KEY);
    return raw ? (JSON.parse(raw) as BriefRecord) : null;
  } catch {
    return null;
  }
}

export function saveDemoBrief(brief: BriefRecord): void {
  try {
    localStorage.setItem(DEMO_BRIEF_KEY, JSON.stringify(brief));
  } catch {
    /* ignore quota errors */
  }
}
