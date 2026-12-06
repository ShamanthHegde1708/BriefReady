export type RequirementCategory =
  | 'Pages'
  | 'Features'
  | 'Content'
  | 'Deadline'
  | 'Budget'
  | 'Responsibilities'
  | 'Constraints';

export interface ConfirmedRequirement {
  id: string;
  title: string;
  category: RequirementCategory;
  quote: string;
  startIndex: number;
  endIndex: number;
  isManual?: boolean;
}

export interface UnclearRequirement {
  id: string;
  phrase: string;
  whyUnclear: string;
  clarificationNeeded: string;
  startIndex: number;
  endIndex: number;
  resolved?: boolean;
  isManual?: boolean;
}

export interface MissingDecision {
  id: string;
  topic: string;
  category: RequirementCategory | 'Scope' | 'Audience' | 'Hosting' | 'Acceptance';
  description: string;
  impact: string;
  resolved?: boolean;
  isManual?: boolean;
}

export interface VagueWordMatch {
  id: string;
  phrase: string;
  matchedTerm: string;
  whyAmbiguous: string;
  suggestedQuestion: string;
  startIndex: number;
  endIndex: number;
}

export interface BriefSection {
  id: string;
  key:
    | 'overview'
    | 'confirmedScope'
    | 'deliverables'
    | 'confirmedFeatures'
    | 'timeline'
    | 'responsibilities'
    | 'constraints'
    | 'acceptanceCriteria'
    | 'outstandingDecisions'
    | 'custom';
  number: string;
  title: string;
  items: string[];
  emptyFallback: string;
}

export interface DeliverableItem {
  id: string;
  name: string;
  description: string;
  status: 'Confirmed' | 'In Progress' | 'Done' | 'Pending Confirmation';
  checked: boolean;
  quote?: string;
  isPendingConfirmation?: boolean;
  isManual?: boolean;
}

export type QuestionPriority = 'high' | 'medium' | 'low';

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  context: string;
  sourceType: 'unclear' | 'missing' | 'vague';
}

export type DependencyStatus = 'satisfied' | 'unclear' | 'missing';

export interface RequirementDependency {
  id: string;
  sourceRequirement: string;
  dependsOn: string;
  reason: string;
  status: DependencyStatus;
  severity: 'blocking' | 'recommended';
  suggestedQuestion?: string;
}

export type ChangeClassification =
  | 'new_scope'
  | 'modification'
  | 'timeline_shift'
  | 'clarification'
  | 'removal';

export interface DetectedChangeItem {
  id: string;
  title: string;
  classification: ChangeClassification;
  quote: string;
  conflictsWith?: string;
  dependencyImpact?: string;
  impactLevel: 'high' | 'medium' | 'low';
}

export interface ChangeRequestReport {
  id: string;
  createdAt: string;
  rawChangeRequest: string;
  items: DetectedChangeItem[];
  newDependencies: RequirementDependency[];
  scopeDelta: 'expanded' | 'compressed' | 'clarified' | 'mixed';
  timelineRisk: 'high' | 'medium' | 'low';
  budgetRisk: 'high' | 'medium' | 'low';
  summary: string;
  recommendedQuestions: string[];
}

export interface AnalysisResult {
  id: string;
  createdAt: string;
  originalRequest: string;
  isInsufficient: boolean;
  insufficientReason?: string;
  confirmed: ConfirmedRequirement[];
  unclear: UnclearRequirement[];
  missing: MissingDecision[];
  vagueWords: VagueWordMatch[];
  dependencies?: RequirementDependency[];
  briefSections: BriefSection[];
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
  questions: ClientQuestion[];
  clarityScore: number;
}

export interface AnalysisProvider {
  name: string;
  analyze(rawRequest: string): Promise<AnalysisResult> | AnalysisResult;
}
