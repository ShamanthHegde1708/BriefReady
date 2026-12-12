import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  FileText,
  Loader2,
  Mail,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { EmailComposer } from '../components/EmailComposer';
import { ConfirmDeleteModal } from '../components/ui';
import { AccordionMorph, KineticHeading } from '../components/MotionPrimitives';
import { ClarifyView } from '../components/workspace/ClarifyView';
import { CommunicateView } from '../components/workspace/CommunicateView';
import { PrepareView } from '../components/workspace/PrepareView';
import { RequestToBriefSequence } from '../components/workspace/RequestToBriefSequence';
import { getMorphBriefId } from '../lib/motion';
import { analyzeClientRequest } from '../engine/analyzer';
import { generateBriefSections, generateDeliverables } from '../engine/briefGenerator';
import { generateClientQuestions } from '../engine/questionGenerator';
import { detectRequirementDependencies } from '../engine/dependencyDetector';
import { applyClientReply } from '../engine/replyProcessor';
import { DEFAULT_SAMPLE_REQUEST, SAMPLE_REQUEST_PRESETS } from '../engine/sampleData';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { generateEmailDraft } from '../lib/emailDraft';
import { BRIEF_STATUS, relativeTime } from '../lib/format';
import {
  briefSavePayload,
  defaultBriefTitle,
  loadDemoBrief,
  saveDemoBrief,
  type BriefRecord,
  type EmailRecord,
  type EmailStatus,
} from '../lib/records';
import { useToast } from '../lib/toast';
import type {
  AnalysisResult,
  BriefSection,
  ClientQuestion,
  ConfirmedRequirement,
  DeliverableItem,
  MissingDecision,
  UnclearRequirement,
} from '../types';

const BRIEF_READY_MESSAGES = [
  'Brief created. Ready to go!',
  'Brief successfully generated.',
  'Your brief is ready.',
  'Clarity achieved.',
  'Brief ready. Next step awaits.',
  'Successfully crafted.',
  'From request to clarity.',
  "Brief complete. You're all set.",
] as const;

function pickBriefReadyMessage(): string {
  return BRIEF_READY_MESSAGES[Math.floor(Math.random() * BRIEF_READY_MESSAGES.length)] ?? BRIEF_READY_MESSAGES[0];
}

const STEPS = [
  { id: 1, label: 'Understand', caption: 'Paste the request' },
  { id: 2, label: 'Clarify', caption: 'Sort what is known' },
  { id: 3, label: 'Prepare', caption: 'Shape the brief' },
  { id: 4, label: 'Communicate', caption: 'Ask the client' },
] as const;

export function Workspace() {
  const { user, loading: authLoading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draftText, setDraftText] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [title, setTitle] = useState('');
  const [sections, setSections] = useState<BriefSection[]>([]);
  const [originalSections, setOriginalSections] = useState<BriefSection[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>([]);
  const [pending, setPending] = useState<DeliverableItem[]>([]);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [briefId, setBriefId] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [justAnalyzed, setJustAnalyzed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeEmail, setActiveEmail] = useState<EmailRecord | null>(null);
  const [generatedReplyDraft, setGeneratedReplyDraft] = useState<{
    subject: string;
    body: string;
    record?: EmailRecord;
  } | null>(null);

  const briefIdRef = useRef<string | null>(null);
  const hydratedRef = useRef(false);
  const lastQueryRef = useRef<string | null>(null);

  const hasAnalysis = Boolean(analysis);

  const resetToEmpty = () => {
    setDraftText('');
    setAnalysis(null);
    setTitle('');
    setSections([]);
    setOriginalSections([]);
    setDeliverables([]);
    setPending([]);
    setQuestions([]);
    setActiveId(null);
    setBriefId(null);
    briefIdRef.current = null;
    setUpdatedAt(null);
    setEmails([]);
    setActiveEmail(null);
    setGeneratedReplyDraft(null);
    setJustAnalyzed(false);
    setError(null);
    setStep(1);
    setHydrating(false);
    lastQueryRef.current = '';
    navigate('/workspace', { replace: true });
  };

  const applyBrief = (brief: BriefRecord) => {
    setBriefId(brief.id);
    briefIdRef.current = brief.id;
    setTitle(brief.title);
    setDraftText(brief.originalRequest);
    setAnalysis(brief.analysis);
    setSections(brief.briefSections);
    setOriginalSections(brief.analysis?.briefSections ?? brief.briefSections);
    setDeliverables(brief.deliverables);
    setPending(brief.pendingDeliverables);
    setQuestions(brief.questions);
    setActiveId(brief.analysis?.confirmed[0]?.id ?? null);
    setUpdatedAt(brief.updatedAt);
    setStep(2);
  };

  // Hydrate from a saved brief, the demo store, or a sample deep link.
  useEffect(() => {
    if (authLoading) return;
    const queryKey = searchParams.toString();
    if (hydratedRef.current && lastQueryRef.current === queryKey) return;
    hydratedRef.current = true;
    lastQueryRef.current = queryKey;

    const briefParam = searchParams.get('brief');
    const demoParam = searchParams.get('demo') === '1';
    const sampleParam = searchParams.get('sample');

    if (briefParam) {
      if (!user) {
        setHydrating(false);
        return;
      }
      if (briefIdRef.current !== briefParam) {
        setHydrating(true);
        api<{ brief: BriefRecord }>(`/briefs/${briefParam}`)
          .then(({ brief }) => applyBrief(brief))
          .catch((err) => setError(err instanceof Error ? err.message : 'Could not open that brief.'))
          .finally(() => setHydrating(false));
      } else {
        setHydrating(false);
      }
      return;
    }

    if (demoParam || sampleParam) {
      const demo = loadDemoBrief();
      if (demo && !sampleParam) applyBrief(demo);
      else if (demoParam && !sampleParam) setDraftText(DEFAULT_SAMPLE_REQUEST);
      if (sampleParam === 'ecommerce') setDraftText(DEFAULT_SAMPLE_REQUEST);
    } else if (briefIdRef.current) {
      setDraftText('');
      setAnalysis(null);
      setTitle('');
      setSections([]);
      setOriginalSections([]);
      setDeliverables([]);
      setPending([]);
      setQuestions([]);
      setActiveId(null);
      setBriefId(null);
      briefIdRef.current = null;
      setUpdatedAt(null);
      setEmails([]);
      setActiveEmail(null);
      setStep(1);
    }

    setHydrating(false);
  }, [authLoading, user, searchParams]);

  // Autosave: server when signed in, local storage in demo mode.
  useEffect(() => {
    if (hydrating || !hydratedRef.current || !analysis) return;

    const payload = briefSavePayload({
      title: title || 'Untitled project',
      originalRequest: analysis.originalRequest,
      analysis,
      briefSections: sections,
      deliverables,
      pendingDeliverables: pending,
      questions,
    });

    if (!user) {
      saveDemoBrief({
        id: briefIdRef.current ?? 'demo',
        title: title || 'Untitled project',
        originalRequest: analysis.originalRequest,
        analysis,
        briefSections: sections,
        deliverables,
        pendingDeliverables: pending,
        questions,
        status: (payload.status as BriefRecord['status']) ?? 'draft',
        createdAt: updatedAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setUpdatedAt(new Date().toISOString());
      return;
    }

    const timer = setTimeout(async () => {
      setSaving(true);
      try {
        if (briefIdRef.current && briefIdRef.current !== 'demo') {
          const result = await api<{ brief: BriefRecord }>(`/briefs/${briefIdRef.current}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          setUpdatedAt(result.brief.updatedAt);
        } else {
          const result = await api<{ brief: BriefRecord }>('/briefs', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          briefIdRef.current = result.brief.id;
          setBriefId(result.brief.id);
          setUpdatedAt(result.brief.updatedAt);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not save this brief.', 'error');
      } finally {
        setSaving(false);
      }
    }, 900);

    return () => clearTimeout(timer);
    // updatedAt is intentionally excluded: writing it would retrigger autosave forever.
  }, [hydrating, analysis, title, sections, deliverables, pending, questions, user, notify]);

  // Communication history + provider status
  useEffect(() => {
    if (!user) {
      setEmailConfigured(false);
      return;
    }
    api<EmailStatus>('/email/status')
      .then((status) => setEmailConfigured(status.configured))
      .catch(() => setEmailConfigured(false));
  }, [user]);

  useEffect(() => {
    if (!user || !briefId) return;
    api<{ emails: EmailRecord[] }>(`/emails?briefId=${encodeURIComponent(briefId)}`)
      .then((data) => setEmails(data.emails))
      .catch(() => setEmails([]));
  }, [user, briefId, composerOpen]);

  const handleAnalyze = () => {
    setError(null);
    if (!draftText.trim()) {
      setError('Paste the client request first — even a short message is enough to begin.');
      return;
    }
    setIsAnalyzing(true);
    window.setTimeout(() => {
      const result = analyzeClientRequest(draftText);
      setIsAnalyzing(false);
      if (result.isInsufficient) {
        setError(result.insufficientReason ?? 'This request is too short to analyse reliably.');
        return;
      }
      setAnalysis(result);
      setSections(result.briefSections);
      setOriginalSections(result.briefSections);
      setDeliverables(result.deliverables);
      setPending(result.pendingDeliverables);
      setQuestions(result.questions);
      setTitle((prev) => (prev.trim() ? prev : defaultBriefTitle(result)));
      setActiveId(result.confirmed[0]?.id ?? result.unclear[0]?.id ?? result.missing[0]?.id ?? null);
      setGeneratedReplyDraft(null);
      setJustAnalyzed(true);
      setStep(2);
      notify(pickBriefReadyMessage());
    }, 380);
  };

  const updateConfirmed = (item: ConfirmedRequirement) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      const confirmed = prev.confirmed.map((current) => (current.id === item.id ? item : current));
      return {
        ...prev,
        confirmed,
        dependencies: detectRequirementDependencies(confirmed, prev.unclear, prev.missing, prev.originalRequest),
      };
    });
  };

  const commitClarification = (
    nextUnclear: UnclearRequirement[],
    nextMissing: MissingDecision[],
  ) => {
    if (!analysis) return;
    const nextQuestions = generateClientQuestions(nextUnclear, nextMissing, analysis.vagueWords);
    const { pendingDeliverables: nextPending } = generateDeliverables(analysis.confirmed, nextUnclear, nextMissing);
    const nextDeps = detectRequirementDependencies(analysis.confirmed, nextUnclear, nextMissing, analysis.originalRequest);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            unclear: nextUnclear,
            missing: nextMissing,
            dependencies: nextDeps,
            pendingDeliverables: nextPending,
            questions: nextQuestions,
          }
        : prev,
    );
    setPending(nextPending);
    setQuestions(nextQuestions);
  };

  const handleApplyReply = (replyText: string) => {
    if (!analysis) return null;
    const result = applyClientReply(analysis, replyText, deliverables, pending);
    setAnalysis(result.analysis);
    setDraftText(result.analysis.originalRequest);
    setSections(result.analysis.briefSections);
    setOriginalSections(result.analysis.briefSections);
    setDeliverables(result.deliverables);
    setPending(result.pendingDeliverables);
    setQuestions(result.analysis.questions);

    const latestEmail = emails[0];
    const nextDraft = generateEmailDraft(result.analysis, {
      tone: 'professional',
      length: 'balanced',
      clientName: latestEmail?.clientName,
      senderName: user?.name,
      projectTitle: title || undefined,
    });
    setGeneratedReplyDraft(nextDraft);

    if (user) {
      void (async () => {
        try {
          let targetBriefId = briefIdRef.current;
          if (!targetBriefId) {
            const createdBrief = await api<{ brief: BriefRecord }>('/briefs', {
              method: 'POST',
              body: JSON.stringify(
                briefSavePayload({
                  title: title || 'Untitled project',
                  originalRequest: result.analysis.originalRequest,
                  analysis: result.analysis,
                  briefSections: result.analysis.briefSections,
                  deliverables: result.deliverables,
                  pendingDeliverables: result.pendingDeliverables,
                  questions: result.analysis.questions,
                }),
              ),
            });
            targetBriefId = createdBrief.brief.id;
            briefIdRef.current = targetBriefId;
            setBriefId(targetBriefId);
            setUpdatedAt(createdBrief.brief.updatedAt);
          }

          const existingUnsent = emails.find((item) => item.status === 'draft');
          const savedDraft = existingUnsent
            ? await api<{ email: EmailRecord }>(`/emails/${existingUnsent.id}`, {
                method: 'PATCH',
                body: JSON.stringify({
                  briefId: targetBriefId,
                  projectTitle: title || 'Untitled project',
                  to: existingUnsent.to,
                  clientName: existingUnsent.clientName,
                  subject: nextDraft.subject,
                  body: nextDraft.body,
                  tone: existingUnsent.tone || 'professional',
                  length: existingUnsent.length || 'balanced',
                  attachBrief: existingUnsent.attachBrief,
                }),
              })
            : await api<{ email: EmailRecord }>('/emails', {
                method: 'POST',
                body: JSON.stringify({
                  briefId: targetBriefId,
                  projectTitle: title || 'Untitled project',
                  to: latestEmail?.to ?? '',
                  clientName: latestEmail?.clientName ?? '',
                  subject: nextDraft.subject,
                  body: nextDraft.body,
                  tone: 'professional',
                  length: 'balanced',
                  attachBrief: true,
                }),
              });
          setEmails((prev) => [savedDraft.email, ...prev.filter((item) => item.id !== savedDraft.email.id)]);
          setGeneratedReplyDraft({ ...nextDraft, record: savedDraft.email });
          if (activeEmail && activeEmail.id === savedDraft.email.id) {
            setActiveEmail(savedDraft.email);
          }
        } catch {
          /* keep local preview draft if server draft save fails */
        }
      })();
    }

    notify(result.summary);
    return result;
  };

  const handleResolveQuestion = (question: ClientQuestion) => {
    if (!analysis) return;
    let nextUnclear = analysis.unclear;
    let nextMissing = analysis.missing;
    let nextVague = analysis.vagueWords;

    if (question.id.startsWith('q-unc-')) {
      const targetId = question.id.slice('q-unc-'.length);
      nextUnclear = analysis.unclear.filter((u) => u.id !== targetId);
    } else if (question.id.startsWith('q-mis-')) {
      const targetId = question.id.slice('q-mis-'.length);
      nextMissing = analysis.missing.filter((m) => m.id !== targetId);
    } else if (question.id.startsWith('q-vag-')) {
      const targetId = question.id.slice('q-vag-'.length);
      nextVague = analysis.vagueWords.filter((v) => v.id !== targetId);
    }

    const nextQuestions = generateClientQuestions(nextUnclear, nextMissing, nextVague).filter((q) => q.id !== question.id);
    const nextSections = generateBriefSections(analysis.confirmed, nextUnclear, nextMissing);
    const { pendingDeliverables: nextPending } = generateDeliverables(analysis.confirmed, nextUnclear, nextMissing);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            unclear: nextUnclear,
            missing: nextMissing,
            vagueWords: nextVague,
            briefSections: nextSections,
            pendingDeliverables: nextPending,
            questions: nextQuestions,
          }
        : prev,
    );
    setSections(nextSections);
    setPending(nextPending);
    setQuestions(nextQuestions);
    notify('Pending clarification marked as answered.');
  };

  const derivedStatus: BriefRecord['status'] =
    sections.some((section) => section.items.includes('To be confirmed')) ? 'in_review' : hasAnalysis ? 'ready' : 'draft';
  const statusMeta = BRIEF_STATUS[derivedStatus];

  const composerBrief: BriefRecord | null = analysis
    ? {
        id: briefId ?? '',
        title: title || 'Untitled project',
        originalRequest: analysis.originalRequest,
        analysis,
        briefSections: sections,
        deliverables,
        pendingDeliverables: pending,
        questions,
        status: derivedStatus,
        createdAt: updatedAt ?? new Date().toISOString(),
        updatedAt: updatedAt ?? new Date().toISOString(),
      }
    : null;

  const openComposer = async (selected?: EmailRecord) => {
    if (!user) {
      notify('Create a free account to draft, send, and keep client email history.', 'info');
      navigate('/register');
      return;
    }
    if (analysis && !briefIdRef.current) {
      try {
        const payload = briefSavePayload({
          title: title || 'Untitled project',
          originalRequest: analysis.originalRequest,
          analysis,
          briefSections: sections,
          deliverables,
          pendingDeliverables: pending,
          questions,
        });
        const result = await api<{ brief: BriefRecord }>('/briefs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        briefIdRef.current = result.brief.id;
        setBriefId(result.brief.id);
        setUpdatedAt(result.brief.updatedAt);
      } catch {
        /* continue opening composer even if initial brief save fails */
      }
    }
    const targetEmail = selected ?? generatedReplyDraft?.record ?? null;
    setActiveEmail(targetEmail);
    setComposerOpen(true);
  };

  if (hydrating) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-72" />
        <div className="skeleton h-16 w-full" />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="skeleton h-64 lg:col-span-7" />
          <div className="skeleton h-64 lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!user && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-4 py-2.5 text-xs text-ink">
          <span className="font-semibold">Demo mode</span>
          <span className="text-muted">Saved on this device only. Sign in to keep briefs and send email.</span>
          <Link to="/register" className="ml-auto font-medium text-accent-strong hover:underline">
            Create a free account →
          </Link>
        </div>
      )}

      {/* Header */}
      {(() => {
        const requestedBriefId = searchParams.get('brief') ?? briefId;
        const morphTargetId = getMorphBriefId();
        const isMorphTarget = Boolean(morphTargetId && requestedBriefId && morphTargetId === requestedBriefId);
        return (
          <div
            style={{ viewTransitionName: isMorphTarget ? 'brief-morph-card' : undefined }}
            className="flex flex-col gap-3 rounded-2xl sm:flex-row sm:items-start sm:justify-between sm:gap-4"
          >
            <div className="min-w-0 w-full sm:flex-1">
              <Link to={user ? '/briefs' : '/'} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted hover:text-ink">
                <ArrowLeft className="h-3 w-3" /> {user ? 'All briefs' : 'Back to BriefReady'}
              </Link>
              <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Untitled project"
                  aria-label="Project title"
                  className="min-w-[12rem] max-w-full flex-1 bg-transparent text-[1.7rem] leading-tight text-ink outline-none placeholder:text-faint sm:text-[2rem]"
                  style={{
                    fontFamily: 'var(--heading-font)',
                    viewTransitionName: isMorphTarget ? 'brief-morph-title' : undefined,
                  }}
                />
                {hasAnalysis && (
                  <span className={`chip ${statusMeta.tone === 'ok' ? 'chip-ok' : statusMeta.tone === 'warn' ? 'chip-warn' : 'chip-accent'}`}>
                    {statusMeta.label}
                  </span>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-faint">
                <span>
                  {saving ? 'Saving…' : updatedAt ? `Saved ${relativeTime(updatedAt)}` : 'Nothing saved yet'}
                </span>
                {hasAnalysis && (
                  <>
                    <span className="h-2.5 w-px bg-line" />
                    <span>{analysis!.confirmed.length} confirmed</span>
                    <span>·</span>
                    <span>{analysis!.unclear.length + analysis!.missing.length} open decisions</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <button type="button" onClick={resetToEmpty} className="btn btn-ghost btn-sm">
                <RotateCcw className="h-3.5 w-3.5" /> New request
              </button>
              <button type="button" onClick={() => openComposer()} disabled={!hasAnalysis} className="btn btn-primary btn-sm">
                <Mail className="h-3.5 w-3.5" /> Draft email to client
              </button>
            </div>
          </div>
        );
      })()}

      {/* Progress */}
      <div className="interactive-card rounded-2xl border border-line bg-surface p-2">
        <ol className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          {STEPS.map((item, index) => {
            const active = step === item.id;
            const done = step > item.id;
            const disabled = !hasAnalysis && item.id !== 1;
            return (
              <li key={item.id} className="flex min-w-0 items-center gap-1.5 sm:flex-1">
                <button
                  type="button"
                  onClick={() => !disabled && setStep(item.id)}
                  disabled={disabled}
                  aria-current={active ? 'step' : undefined}
                  className={`flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors duration-150 sm:gap-2.5 sm:px-2.5 ${
                    active
                      ? 'bg-accent-tint shadow-[0_2px_10px_-6px_var(--accent-line)]'
                      : disabled
                        ? 'opacity-45'
                        : 'hover:bg-surface2'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold sm:h-6 sm:w-6 ${
                      done
                        ? 'bg-[var(--ok-dot)] text-white'
                        : active
                          ? 'bg-[var(--btn-bg,var(--accent-strong))] text-[var(--btn-ink,var(--on-accent))]'
                          : 'border border-line text-faint'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : String(item.id).padStart(2, '0')}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate text-[12px] font-medium ${active ? 'text-accent-strong' : 'text-ink'}`}>
                      {item.label}
                    </span>
                    <span className="hidden truncate text-[10px] text-faint sm:block">{item.caption}</span>
                  </span>
                </button>
                {index < STEPS.length - 1 && (
                  <svg
                    width="22"
                    height="10"
                    viewBox="0 0 22 10"
                    fill="none"
                    className="hidden shrink-0 sm:block"
                    aria-hidden="true"
                  >
                    <line
                      x1="1"
                      y1="5"
                      x2="21"
                      y2="5"
                      stroke="var(--alpha-border)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1="1"
                      y1="5"
                      x2="21"
                      y2="5"
                      stroke="var(--accent-strong)"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      data-active={step > item.id ? 'true' : 'false'}
                      className="svg-path-connector"
                    />
                  </svg>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-1 flex gap-1 px-2 pb-1">
          {STEPS.map((item) => (
            <span
              key={item.id}
              className={`h-0.5 flex-1 rounded-full transition-colors ${step >= item.id ? 'bg-[var(--btn-bg,var(--accent-strong))]' : 'bg-line'}`}
            />
          ))}
        </div>
      </div>

      {/* STEP 1 — Understand */}
      {step === 1 && (
        <div className="fade-in grid gap-4 lg:grid-cols-12">
          <section className="interactive-card focus-spotlight lg:col-span-8 rounded-[22px] border border-line bg-surface p-5 sm:p-7">
            <p className="eyebrow">Step 01 · Understand</p>
            <h1 className="mt-2 text-[1.8rem] leading-tight text-ink sm:text-[2.1rem]">
              <KineticHeading as="span" text="Let's understand your project." triggerOnView={false} />
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Paste the exact message your client sent — email, WhatsApp, Slack, or your notes from a call. We keep it
              visible while we sort facts from assumptions.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-faint">Try a sample:</span>
              {SAMPLE_REQUEST_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDraftText(preset.text)}
                  className="rounded-full border border-line bg-surface2 px-2.5 py-1 text-[11px] text-muted transition-all hover:-translate-y-0.5 hover:border-linestrong hover:text-ink active:scale-[0.97]"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDraftText(DEFAULT_SAMPLE_REQUEST)}
                className="ml-auto inline-flex items-center gap-1 rounded-full border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-2.5 py-1 text-[11px] font-medium text-accent-strong transition-all hover:-translate-y-0.5 active:scale-[0.97]"
              >
                <Wand2 className="h-3 w-3" /> Example request
              </button>
            </div>

            <label htmlFor="client-request" className="sr-only">
              Client Request Message
            </label>
            <textarea
              id="client-request"
              value={draftText}
              onChange={(event) => {
                setDraftText(event.target.value);
                if (error) setError(null);
              }}
              rows={10}
              placeholder="Example: Hi, I need a modern e-commerce website for my clothing brand. It should have a nice design, product pages, a shopping cart, and payment integration. Make it mobile-friendly and finish it ASAP. I will share the logo later."
              className="textarea font-doc mt-3 text-sm"
            />

            {error && (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-4 py-3 text-xs leading-relaxed text-[color:var(--alert-ink)]">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[11px] text-faint">
                {isAnalyzing ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-accent-strong">
                    <Sparkles className="h-3 w-3 animate-pulse" />
                    Parsing confirmed scope &amp; open questions…
                  </span>
                ) : (
                  <>
                    {draftText.length} characters · {draftText.trim() ? draftText.trim().split(/\s+/).length : 0} words
                  </>
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  disabled={!draftText}
                  className="btn btn-ghost btn-sm"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
                <button type="button" onClick={handleAnalyze} disabled={isAnalyzing} className="btn btn-primary">
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Analysing…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" /> {hasAnalysis ? 'Re-analyse request' : 'Analyze request'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-[22px] border border-line bg-surface p-5">
              <p className="eyebrow">What happens next</p>
              <ol className="mt-3 space-y-3">
                {[
                  ['Read the source', 'Every requirement keeps its original wording and position.'],
                  ['Sort three ways', 'Confirmed, unclear, or missing — with the reason why.'],
                  ['Ask before building', 'Prioritised questions become a real client email.'],
                ].map(([heading, copy], index) => (
                  <li key={heading} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-tint font-mono text-[9px] font-semibold text-accent-strong">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-[12px] font-medium text-ink">{heading}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{copy}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[22px] border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-5">
              <p className="flex items-center gap-2 text-[12px] font-medium text-[color:var(--ok-ink)]">
                <Check className="h-3.5 w-3.5" /> The one rule
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[color:var(--ok-ink)]/90">
                If it was not written, it is not confirmed. BriefReady never invents page counts, budgets, deadlines, or
                acceptance criteria.
              </p>
            </div>

            {hasAnalysis && (
              <div className="rounded-[22px] border border-line bg-surface p-5">
                <p className="text-[12px] font-medium text-ink">Original request</p>
                <p className="mt-2 line-clamp-6 text-[11px] leading-relaxed text-muted">{analysis!.originalRequest}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="chip chip-ok !text-[10px]">{analysis!.confirmed.length} confirmed</span>
                  <span className="chip chip-warn !text-[10px]">{analysis!.unclear.length} unclear</span>
                  <span className="chip chip-alert !text-[10px]">{analysis!.missing.length} missing</span>
                </div>
              </div>
            )}

            <div className="rounded-[22px] border border-line bg-surface p-4 space-y-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
                Quick FAQ
              </p>
              <AccordionMorph title="What counts as confirmed?">
                <p className="px-3.5 pb-3 text-[11px] leading-relaxed text-muted">
                  Only facts written directly by the client. Every confirmed requirement stays linked to its supporting quote.
                </p>
              </AccordionMorph>
              <AccordionMorph title="How are missing decisions caught?">
                <p className="px-3.5 pb-3 text-[11px] leading-relaxed text-muted">
                  BriefReady checks essential project areas like timeline, budget, page count, and asset owners against your scope.
                </p>
              </AccordionMorph>
              <AccordionMorph title="Can I edit the final brief?">
                <p className="px-3.5 pb-3 text-[11px] leading-relaxed text-muted">
                  Yes — sections, bullets, deliverables, and email drafts remain completely editable before exporting or sending.
                </p>
              </AccordionMorph>
            </div>
          </aside>
        </div>
      )}

      {/* STEP 2 — Clarify */}
      {step === 2 && analysis && (
        <div className="fade-in space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow">Step 02 · Clarify</p>
                {justAnalyzed && (
                  <span className="chip chip-ok !py-0.5 !text-[10px]">
                    Brief generated
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-2xl text-ink">
                <KineticHeading as="span" text="What do we actually know?" triggerOnView={false} />
              </h2>
            </div>
            <p className="max-w-sm text-[11px] leading-relaxed text-muted">
              Three honest buckets. Select any card to highlight the exact phrase it came from.
            </p>
          </div>
          <RequestToBriefSequence
            analysis={analysis}
            deliverablesCount={deliverables.length}
            sectionsCount={sections.length}
            questionsCount={questions.length}
            deliverables={deliverables}
            sections={sections}
            justAnalyzed={justAnalyzed}
            onNavigateStep={(targetStep) => setStep(targetStep)}
          />
          <ClarifyView
            projectTitle={title || defaultBriefTitle(analysis)}
            analysis={analysis}
            activeId={activeId}
            justAnalyzed={justAnalyzed}
            onActiveChange={setActiveId}
            onUpdateConfirmed={updateConfirmed}
            onRemoveConfirmed={(id) =>
              setAnalysis((prev) => {
                if (!prev) return prev;
                const confirmed = prev.confirmed.filter((item) => item.id !== id);
                return {
                  ...prev,
                  confirmed,
                  dependencies: detectRequirementDependencies(confirmed, prev.unclear, prev.missing, prev.originalRequest),
                };
              })
            }
            onAddConfirmed={(item) =>
              setAnalysis((prev) => {
                if (!prev) return prev;
                const confirmed = [...prev.confirmed, { ...item, id: `conf-manual-${Date.now()}` }];
                return {
                  ...prev,
                  confirmed,
                  dependencies: detectRequirementDependencies(confirmed, prev.unclear, prev.missing, prev.originalRequest),
                };
              })
            }
            onRemoveUnclear={(id) =>
              analysis && commitClarification(analysis.unclear.filter((item) => item.id !== id), analysis.missing)
            }
            onAddUnclear={(item) =>
              analysis &&
              commitClarification(
                [...analysis.unclear, { ...item, id: `unc-manual-${Date.now()}` }],
                analysis.missing,
              )
            }
            onRemoveMissing={(id) =>
              analysis && commitClarification(analysis.unclear, analysis.missing.filter((item) => item.id !== id))
            }
            onAddMissing={(item) =>
              analysis &&
              commitClarification(analysis.unclear, [...analysis.missing, { ...item, id: `mis-manual-${Date.now()}` }])
            }
          />
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => setStep(1)} className="btn btn-ghost btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to the request
            </button>
            <button type="button" onClick={() => setStep(3)} className="btn btn-primary btn-sm">
              Prepare the brief <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 — Prepare */}
      {step === 3 && analysis && (
        <div className="fade-in space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Step 03 · Prepare</p>
              <h2 className="mt-1.5 text-2xl text-ink">
                <KineticHeading as="span" text="Turn understanding into a document." triggerOnView={false} />
              </h2>
            </div>
            <p className="max-w-sm text-[11px] leading-relaxed text-muted">
              Edit freely. Green points came from the client; anything you add is labelled. Generated brief is never
              locked.
            </p>
          </div>
          <PrepareView
            title={title || 'Untitled project'}
            onTitleChange={setTitle}
            sections={sections}
            originalSections={originalSections}
            onChangeSections={setSections}
            onRestore={() => {
              setSections(originalSections);
              notify('Restored the generated brief.');
            }}
            deliverables={deliverables}
            pendingDeliverables={pending}
            onChangeDeliverables={setDeliverables}
            onChangePending={setPending}
            updatedAt={updatedAt}
            saving={saving}
            analysis={analysis}
            animateTyping={justAnalyzed}
            onMergeChangeRequest={(changeText) => handleApplyReply(changeText)}
          />
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => setStep(2)} className="btn btn-ghost btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to clarify
            </button>
            <button type="button" onClick={() => setStep(4)} className="btn btn-primary btn-sm">
              Ask the client <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4 — Communicate */}
      {step === 4 && analysis && (
        <div className="fade-in space-y-4">
          <CommunicateView
            questions={questions}
            onDraftEmail={() => openComposer()}
            onSelectEmail={(email) => openComposer(email)}
            onApplyReply={handleApplyReply}
            onResolveQuestion={handleResolveQuestion}
            generatedDraft={generatedReplyDraft}
            emails={emails}
            emailConfigured={emailConfigured}
            canSend={Boolean(user)}
          />
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" onClick={() => setStep(3)} className="btn btn-ghost btn-sm">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to the brief
            </button>
            <Link to={user ? '/client-connect' : '/register'} className="btn btn-secondary btn-sm">
              <FileText className="h-3.5 w-3.5" /> {user ? 'Communication history' : 'Save this workspace'}
            </Link>
          </div>
        </div>
      )}

      {composerOpen && (
        <EmailComposer
          open={composerOpen}
          onClose={() => {
            setComposerOpen(false);
            setActiveEmail(null);
          }}
          brief={composerBrief}
          analysis={analysis}
          existing={activeEmail}
          userName={user?.name ?? ''}
          userEmail={user?.email ?? ''}
          onStatusChange={(next) => setEmailConfigured(next.configured)}
          onSaved={(email) => {
            setEmails((prev) => {
              const others = prev.filter((item) => item.id !== email.id);
              return [email, ...others];
            });
            setActiveEmail(email);
          }}
        />
      )}

      <ConfirmDeleteModal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setDraftText('');
          setConfirmClearOpen(false);
          notify('Request draft cleared.');
        }}
        title="Clear client request draft?"
        description="This clears the text currently typed or pasted into Step 1."
        itemName={draftText.trim() ? `${draftText.trim().slice(0, 60)}${draftText.trim().length > 60 ? '…' : ''}` : 'Current request draft'}
        consequence="Any unsaved wording in the request editor will be cleared."
        confirmLabel="Clear draft"
        cancelLabel="Keep text"
      />
    </div>
  );
}
