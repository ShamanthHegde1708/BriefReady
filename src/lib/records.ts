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

export interface ReminderSettings {
  autoRemindEnabled: boolean;
  cadenceDays: number;
  remindApprovals: boolean;
  remindQuestions: boolean;
  remindOverdue: boolean;
  lastSweepAt: string | null;
}

export interface ReminderRecord {
  id: string;
  briefId: string | null;
  projectTitle: string;
  kind: 'pending_approval' | 'unanswered_questions' | 'overdue_feedback';
  targetRefId: string;
  clientName: string;
  clientEmail: string;
  summary: string;
  openCount: number;
  dueAt: string;
  status: 'pending' | 'overdue' | 'sent' | 'dismissed';
  autoSend: boolean;
  sentCount: number;
  lastSentAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineTaskRecord {
  id: string;
  title: string;
  owner: 'Developer' | 'Client';
  dueDate: string;
  completed: boolean;
  estimatedHours: number;
  reminderMinutes: number;
}

export interface TimelinePhaseRecord {
  id: string;
  number: string;
  title: string;
  milestoneTitle: string;
  targetDate: string;
  summary: string;
  tasks: TimelineTaskRecord[];
}

export interface ProjectTimelineRecord {
  id: string;
  briefId: string | null;
  projectTitle: string;
  startDate: string;
  targetLaunchDate: string;
  phases: TimelinePhaseRecord[];
  googleSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarStatusView {
  googleOAuthConfigured: boolean;
  connectedEmail: string | null;
  feedUrl: string | null;
}

export interface ApprovalEventRecord {
  id: string;
  type: 'created' | 'shared' | 'viewed' | 'approved' | 'changes_requested';
  actor: string;
  timestamp: string;
  version: string;
  note: string;
}

export interface ApprovalRecordView {
  id: string;
  briefId: string | null;
  projectTitle: string;
  kind: 'brief' | 'quotation' | 'scope_change';
  version: string;
  title: string;
  summary: string;
  quotationAmount: string;
  items: string[];
  snapshotHash: string;
  shareUrl: string;
  status: 'pending' | 'approved' | 'changes_requested';
  clientName: string;
  clientEmail: string;
  acknowledgementText: string;
  signedByName: string | null;
  signedByEmail: string | null;
  signedAt: string | null;
  clientComment: string | null;
  events: ApprovalEventRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicApprovalView {
  projectTitle: string;
  kind: 'brief' | 'quotation' | 'scope_change';
  version: string;
  title: string;
  summary: string;
  quotationAmount: string;
  items: string[];
  snapshotHash: string;
  status: 'pending' | 'approved' | 'changes_requested';
  clientName: string;
  acknowledgementText: string;
  signedByName: string | null;
  signedAt: string | null;
  clientComment: string | null;
  events: ApprovalEventRecord[];
  developerName: string;
  createdAt: string;
}

export type CourtroomEvidenceClass =
  | 'Explicitly promised'
  | 'Implied'
  | 'Mentioned but unconfirmed'
  | 'Out of scope'
  | 'Contradictory'
  | 'Insufficient evidence';

export interface CourtroomEvidenceItem {
  id: string;
  label: string;
  sourceType:
    | 'original_request'
    | 'project_brief'
    | 'confirmed_requirement'
    | 'clarification'
    | 'scope_change'
    | 'communication'
    | 'approval'
    | 'supporting_doc';
  sourceTitle: string;
  excerpt: string;
  timestamp?: string;
  classification: CourtroomEvidenceClass;
  relevanceScore: number;
}

export interface CourtroomTurn {
  id: string;
  stage: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  stageTitle: string;
  speakerRole: 'judge' | 'client_lawyer' | 'developer_lawyer';
  speakerName: string;
  headline: string;
  statement: string;
  citedEvidenceIds: string[];
  questionPrompt?: string;
  timestamp: string;
}

export type CourtroomVerdictOutcome =
  | 'Developer fulfilled the agreed requirements.'
  | "Client's claim is supported by the original agreement."
  | 'The requirement was ambiguous and should have been clarified.'
  | 'The feature was introduced after the agreed scope.'
  | 'Insufficient evidence to reach a conclusion.';

export interface CourtroomVerdict {
  outcome: CourtroomVerdictOutcome;
  summaryOfDispute: string;
  clientStrongestArguments: string[];
  developerStrongestArguments: string[];
  supportingEvidenceClient: string[];
  supportingEvidenceDeveloper: string[];
  missingOrUnclearRequirements: string[];
  contradictionsIdentified: string[];
  finalAssessment: string;
  confidenceLevel: 'High' | 'Medium' | 'Low';
  confidencePercent: number;
  confidenceReasoning: string;
  recommendedResolution: string;
  disclaimer: string;
}

export interface CourtroomCaseRecord {
  id: string;
  briefId: string | null;
  projectTitle: string;
  caseTitle: string;
  clientName: string;
  developerName: string;
  disputedFeature: string;
  claimSummary: string;
  supportingDocs: Array<{ id: string; title: string; content: string; addedAt: string }>;
  aiMode: 'openai' | 'gemini' | 'anthropic' | 'evidence-engine';
  aiNotice: string;
  status: 'in_session' | 'verdict_delivered';
  currentStage: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  evidence: CourtroomEvidenceItem[];
  turns: CourtroomTurn[];
  benchAnswers: Array<{ question: string; answer: string; answeredAt: string }>;
  verdict: CourtroomVerdict | null;
  createdAt: string;
  updatedAt: string;
}
