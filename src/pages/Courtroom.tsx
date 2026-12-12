import {
  AlertCircle,
  BookOpen,
  Briefcase,
  ChevronRight,
  Gavel,
  MessageSquare,
  Play,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KineticHeading } from '../components/MotionPrimitives';
import { ConfirmDeleteModal, EmptyState, Field, FormError, PageHeading, Spinner, DropdownSelect } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, relativeTime } from '../lib/format';
import type {
  BriefRecord,
  CourtroomCaseRecord,
  CourtroomEvidenceClass,
  CourtroomEvidenceItem,
  CourtroomTurn,
} from '../lib/records';
import { useToast } from '../lib/toast';

const CLASS_CHIP: Record<CourtroomEvidenceClass, string> = {
  'Explicitly promised': 'chip-ok',
  Implied: 'chip-accent',
  'Mentioned but unconfirmed': 'chip-warn',
  'Out of scope': 'chip',
  Contradictory: 'chip-alert',
  'Insufficient evidence': 'chip',
};

const ROLE_META: Record<
  CourtroomTurn['speakerRole'],
  { label: string; border: string; badge: string; bg: string }
> = {
  judge: {
    label: 'Neutral Judge',
    border: 'border-[color:var(--warn-line)]',
    badge: 'chip-warn',
    bg: 'bg-[color:var(--warn-bg)]/45',
  },
  client_lawyer: {
    label: "Client's Lawyer",
    border: 'border-[color:var(--accent-line)]',
    badge: 'chip-accent',
    bg: 'bg-[color:var(--accent-tint)]/35',
  },
  developer_lawyer: {
    label: "Developer's Lawyer",
    border: 'border-[color:var(--ok-line)]',
    badge: 'chip-ok',
    bg: 'bg-[color:var(--ok-bg)]/45',
  },
};

const STAGE_LABELS = [
  '1. Case Introduction',
  "2. Client's Argument",
  "3. Developer's Defence",
  '4. Evidence Examination',
  '5. Cross-Examination',
  '6. Judge Questions',
  '7. Final Verdict',
];

function RoleIcon({ role }: { role: CourtroomTurn['speakerRole'] }) {
  if (role === 'judge') return <Gavel className="h-4 w-4 text-[color:var(--warn-ink)]" />;
  if (role === 'client_lawyer') return <Briefcase className="h-4 w-4 text-accent-strong" />;
  return <ShieldCheck className="h-4 w-4 text-ok" />;
}

export function Courtroom() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [cases, setCases] = useState<CourtroomCaseRecord[]>([]);
  const [activeCaseId, setActiveCaseId] = useState('');
  const [loading, setLoading] = useState(true);

  const [briefId, setBriefId] = useState('');
  const [disputedFeature, setDisputedFeature] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [developerName, setDeveloperName] = useState(user?.name ?? '');
  const [claimSummary, setClaimSummary] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [creating, setCreating] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [advancing, setAdvancing] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [evidenceFilter, setEvidenceFilter] = useState<CourtroomEvidenceClass | 'all'>('all');

  const [benchAnswer, setBenchAnswer] = useState('');
  const [newExhibitTitle, setNewExhibitTitle] = useState('');
  const [newExhibitText, setNewExhibitText] = useState('');
  const [responding, setResponding] = useState(false);

  useEffect(() => {
    if (user?.name) setDeveloperName((prev) => prev || user.name);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    Promise.all([
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<{ cases: CourtroomCaseRecord[] }>('/courtroom/cases'),
    ])
      .then(([bData, cData]) => {
        setBriefs(bData.briefs);
        setCases(cData.cases);
        setBriefId((prev) => prev || bData.briefs[0]?.id || '');
        setActiveCaseId((prev) => prev || cData.cases[0]?.id || '');
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === activeCaseId) ?? null,
    [cases, activeCaseId],
  );

  const selectedBrief = useMemo(
    () => briefs.find((b) => b.id === briefId) ?? null,
    [briefs, briefId],
  );

  const suggestedFeatures = useMemo(() => {
    if (!selectedBrief) return [];
    const list = [
      ...selectedBrief.pendingDeliverables.map((d) => d.name),
      ...selectedBrief.deliverables.map((d) => d.name),
      ...(selectedBrief.analysis?.missing.map((m) => m.topic) ?? []),
    ];
    return Array.from(new Set(list)).slice(0, 6);
  }, [selectedBrief]);

  const selectedEvidence: CourtroomEvidenceItem | null = useMemo(() => {
    if (!activeCase || !selectedEvidenceId) return null;
    return activeCase.evidence.find((e) => e.id === selectedEvidenceId) ?? null;
  }, [activeCase, selectedEvidenceId]);

  const filteredEvidence = useMemo(() => {
    if (!activeCase) return [];
    if (evidenceFilter === 'all') return activeCase.evidence;
    return activeCase.evidence.filter((e) => e.classification === evidenceFilter);
  }, [activeCase, evidenceFilter]);

  const handleStartSimulation = async (e: FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    if (!briefId) {
      setSetupError('Select an existing project first.');
      return;
    }
    if (disputedFeature.trim().length < 2) {
      setSetupError('Specify the disputed feature or requirement to examine.');
      return;
    }

    setCreating(true);
    try {
      const supportingDocs = docContent.trim()
        ? [{ title: docTitle.trim() || 'Submitted Supporting Exhibit', content: docContent.trim() }]
        : [];
      const res = await api<{ caseRecord: CourtroomCaseRecord }>('/courtroom/cases', {
        method: 'POST',
        body: JSON.stringify({
          briefId,
          disputedFeature: disputedFeature.trim(),
          caseTitle: caseTitle.trim(),
          clientName: clientName.trim(),
          developerName: developerName.trim(),
          claimSummary: claimSummary.trim(),
          supportingDocs,
        }),
      });
      setCases((prev) => [res.caseRecord, ...prev]);
      setActiveCaseId(res.caseRecord.id);
      setSelectedEvidenceId(res.caseRecord.evidence[0]?.id ?? null);
      setDisputedFeature('');
      setCaseTitle('');
      setClaimSummary('');
      setDocTitle('');
      setDocContent('');
      notify('Courtroom simulation started. Step through each stage below.', 'success');
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Could not start courtroom simulation.');
    } finally {
      setCreating(false);
    }
  };

  const advanceToStage = async (targetStage?: number) => {
    if (!activeCase || advancing) return;
    const prevCase = activeCase;
    const optimisticStage = (targetStage ?? Math.min(7, activeCase.currentStage + 1)) as CourtroomCaseRecord['currentStage'];
    setCases((prev) =>
      prev.map((c) =>
        c.id === activeCase.id
          ? { ...c, currentStage: optimisticStage, status: optimisticStage === 7 ? 'verdict_delivered' : c.status }
          : c,
      ),
    );
    setAdvancing(true);
    try {
      const res = await api<{ caseRecord: CourtroomCaseRecord }>(`/courtroom/cases/${activeCase.id}/advance`, {
        method: 'POST',
        body: JSON.stringify(targetStage ? { stage: targetStage } : {}),
      });
      setCases((prev) => prev.map((c) => (c.id === res.caseRecord.id ? res.caseRecord : c)));
    } catch (err) {
      setCases((prev) => prev.map((c) => (c.id === prevCase.id ? prevCase : c)));
      notify(err instanceof Error ? err.message : 'Could not advance proceeding.', 'error');
    } finally {
      setAdvancing(false);
    }
  };

  const autoProceedToVerdict = async () => {
    if (!activeCase || autoRunning) return;
    setAutoRunning(true);
    try {
      for (let s = activeCase.currentStage + 1; s <= 7; s += 1) {
        const res = await api<{ caseRecord: CourtroomCaseRecord }>(`/courtroom/cases/${activeCase.id}/advance`, {
          method: 'POST',
          body: JSON.stringify({ stage: s }),
        });
        setCases((prev) => prev.map((c) => (c.id === res.caseRecord.id ? res.caseRecord : c)));
        if (s < 7) {
          await new Promise((r) => setTimeout(r, 420));
        }
      }
      notify('Courtroom proceeding completed and verdict delivered.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not complete simulation.', 'error');
    } finally {
      setAutoRunning(false);
    }
  };

  const submitBenchResponse = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCase || (!benchAnswer.trim() && !newExhibitText.trim())) return;
    setResponding(true);
    try {
      const stage6Turn = activeCase.turns.find((t) => t.stage === 6);
      const res = await api<{ caseRecord: CourtroomCaseRecord }>(`/courtroom/cases/${activeCase.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          question: stage6Turn?.questionPrompt || 'Bench inquiry',
          answer: benchAnswer.trim(),
          docTitle: newExhibitTitle.trim(),
          docContent: newExhibitText.trim(),
        }),
      });
      setCases((prev) => prev.map((c) => (c.id === res.caseRecord.id ? res.caseRecord : c)));
      setBenchAnswer('');
      setNewExhibitTitle('');
      setNewExhibitText('');
      notify('Evidence & response admitted. Verdict updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit response.', 'error');
    } finally {
      setResponding(false);
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<CourtroomCaseRecord | null>(null);

  const deleteCase = async (target: CourtroomCaseRecord) => {
    const id = target.id;
    const previousCases = cases;
    const previousActiveId = activeCaseId;
    const next = cases.filter((c) => c.id !== id);
    setCases(next);
    if (activeCaseId === id) setActiveCaseId(next[0]?.id ?? '');
    setDeleteTarget(null);
    notify('Case removed.');
    try {
      await api(`/courtroom/cases/${id}`, { method: 'DELETE' });
    } catch (err) {
      setCases(previousCases);
      setActiveCaseId(previousActiveId);
      notify(err instanceof Error ? err.message : 'Could not delete case. Restored.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeading
          eyebrow="Dispute Simulator"
          title="Simulated Courtroom — Project Dispute Resolution."
          description="Sign in to examine your actual saved project briefs, client replies, emails, and approvals in a structured 7-stage scope review."
        />
        <EmptyState
          icon={<Gavel className="h-5 w-5" />}
          title="Sign in to run a Dispute Simulation"
          description="Courtroom cases examine real project artifacts isolated to your account and store verdicts securely per project."
          action={
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Dispute Simulator"
        title="Simulated Courtroom — Project Dispute Resolution."
        description="Test whether a disputed feature was truly agreed upon. Three AI roles trace claims directly back to original requests, clarifications, emails, and signed approvals."
      />

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-[22px] border border-[color:var(--alpha-border)] bg-surface p-5 lg:col-span-4">
            <div className="skeleton h-4 w-32 rounded" />
            <div className="skeleton h-10 w-full rounded-lg" />
            <div className="skeleton h-10 w-full rounded-lg" />
            <div className="skeleton h-20 w-full rounded-lg" />
            <div className="skeleton h-10 w-full rounded-full" />
          </div>
          <div className="space-y-4 lg:col-span-8">
            <div className="skeleton h-32 rounded-[22px]" />
            <div className="skeleton h-64 rounded-[22px]" />
          </div>
        </div>
      ) : briefs.length === 0 ? (
        <EmptyState
          icon={<Scale className="h-5 w-5" />}
          title="Create a project brief first"
          description="The Courtroom requires an existing project brief so counsel and the neutral judge can inspect real recorded evidence."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create New Brief
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Case Intake & Saved Cases Docket */}
          <aside className="space-y-4 lg:col-span-4">
            <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5">
              <div className="flex items-center gap-2">
                <Gavel className="h-4 w-4 text-accent" />
                <h2 className="text-lg text-ink">File a dispute simulation</h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Choose a saved project and enter the feature the client claims was promised.
              </p>

              <form onSubmit={handleStartSimulation} className="mt-4 space-y-3" noValidate>
                <FormError message={setupError} />

                <div>
                  <label htmlFor="crt-project" className="label">
                    Existing project *
                  </label>
                  <DropdownSelect
                    id="crt-project"
                    value={briefId}
                    onChange={setBriefId}
                    size="sm"
                    placeholder="Choose a saved project…"
                    options={briefs.map((b) => ({
                      value: b.id,
                      label: b.title,
                      description: `${b.deliverables.length} deliverables · ${b.questions.length} open Qs`,
                      badge: b.analysis ? `${b.analysis.clarityScore}%` : undefined,
                    }))}
                  />
                </div>

                <Field label="Disputed feature / deliverable" required>
                  {(id) => (
                    <input
                      id={id}
                      value={disputedFeature}
                      onChange={(e) => setDisputedFeature(e.target.value)}
                      placeholder="e.g., Custom analytics dashboard or Stripe refunds"
                      className="input text-xs"
                    />
                  )}
                </Field>

                {suggestedFeatures.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedFeatures.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setDisputedFeature(item)}
                        className="rounded-full border border-line bg-surface2 px-2.5 py-0.5 text-[10px] text-muted hover:border-accent-line hover:text-ink"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Field label="Client name">
                    {(id) => (
                      <input
                        id={id}
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Alex Morgan"
                        className="input text-xs"
                      />
                    )}
                  </Field>
                  <Field label="Developer / Studio">
                    {(id) => (
                      <input
                        id={id}
                        value={developerName}
                        onChange={(e) => setDeveloperName(e.target.value)}
                        placeholder={user.name}
                        className="input text-xs"
                      />
                    )}
                  </Field>
                </div>

                <Field label="Case title (optional)">
                  {(id) => (
                    <input
                      id={id}
                      value={caseTitle}
                      onChange={(e) => setCaseTitle(e.target.value)}
                      placeholder="Auto-generated if left blank"
                      className="input text-xs"
                    />
                  )}
                </Field>

                <Field label="Client claim summary (optional)">
                  {(id) => (
                    <textarea
                      id={id}
                      rows={2}
                      value={claimSummary}
                      onChange={(e) => setClaimSummary(e.target.value)}
                      placeholder="Client expected this feature to be part of initial launch..."
                      className="textarea text-xs"
                    />
                  )}
                </Field>

                <details className="rounded-xl border border-line bg-surface2/55 p-3">
                  <summary className="cursor-pointer text-[11px] font-medium text-muted hover:text-ink">
                    + Attach additional supporting note or transcript
                  </summary>
                  <div className="mt-2.5 space-y-2">
                    <input
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Document title (e.g. Call notes Oct 12)"
                      className="input !py-1.5 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={docContent}
                      onChange={(e) => setDocContent(e.target.value)}
                      placeholder="Paste exact chat excerpt, email note, or contract clause..."
                      className="textarea text-xs"
                    />
                  </div>
                </details>

                <button type="submit" disabled={creating} className="btn btn-primary w-full">
                  {creating ? <Spinner /> : <Gavel className="h-4 w-4" />}
                  Start Courtroom Simulation
                </button>
              </form>
            </section>

            {cases.length > 0 && (
              <section className="interactive-card rounded-[22px] border border-line bg-surface p-4">
                <div className="flex items-center justify-between border-b border-line pb-2.5">
                  <h3 className="text-sm font-medium text-ink">Recorded cases</h3>
                  <span className="font-mono text-[10px] text-faint">{cases.length}</span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {cases.map((c) => {
                    const selected = c.id === activeCase?.id;
                    return (
                      <li
                        key={c.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                          selected
                            ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]/55'
                            : 'border-line bg-surface2/50 hover:bg-surface2'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCaseId(c.id);
                            setSelectedEvidenceId(c.evidence[0]?.id ?? null);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-medium text-ink">{c.caseTitle}</p>
                          <p className="mt-0.5 truncate text-[10px] text-muted">
                            {c.status === 'verdict_delivered'
                              ? `Verdict · ${c.verdict?.confidenceLevel ?? ''} confidence`
                              : `In session · Stage ${c.currentStage}/7`}{' '}
                            · {relativeTime(c.updatedAt)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          aria-label={`Delete ${c.caseTitle}`}
                          className="rounded p-1 text-faint hover:text-alert"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </aside>

          {/* Main Courtroom Chamber */}
          <div className="min-w-0 space-y-5 lg:col-span-8">
            {!activeCase ? (
              <EmptyState
                icon={<Scale className="h-6 w-6" />}
                title="Courtroom docket is ready"
                description="Select a project and enter the disputed feature on the left, then click Start Courtroom Simulation."
              />
            ) : (
              <>
                {/* Case Header Card */}
                <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`chip !py-0.5 !text-[10px] ${
                            activeCase.status === 'verdict_delivered' ? 'chip-ok' : 'chip-warn'
                          }`}
                        >
                          {activeCase.status === 'verdict_delivered'
                            ? 'Verdict delivered'
                            : `In session · Stage ${activeCase.currentStage} of 7`}
                        </span>
                        <span className="chip chip-accent !py-0.5 !text-[10px]">
                          {activeCase.aiMode === 'evidence-engine'
                            ? 'Deterministic Evidence Engine'
                            : `${activeCase.aiMode.toUpperCase()} Grounded AI`}
                        </span>
                      </div>
                      <h2 className="mt-2 font-heading text-2xl text-ink">
                        <KineticHeading
                          as="span"
                          text={activeCase.caseTitle}
                          triggerOnView={false}
                          visitKey={`/courtroom::case::${activeCase.id}::${activeCase.caseTitle}`}
                        />
                      </h2>
                      <p className="mt-1 text-xs text-muted">
                        Project: <strong className="text-ink">{activeCase.projectTitle}</strong> · Disputed feature:{' '}
                        <strong className="text-accent-strong">{activeCase.disputedFeature}</strong>
                      </p>
                    </div>

                    {activeCase.currentStage < 7 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => advanceToStage()}
                          disabled={advancing || autoRunning}
                          className="btn btn-primary btn-sm"
                        >
                          {advancing ? <Spinner className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          Next stage ({activeCase.currentStage + 1}/7)
                        </button>
                        <button
                          type="button"
                          onClick={autoProceedToVerdict}
                          disabled={advancing || autoRunning}
                          className="btn btn-secondary btn-sm"
                        >
                          {autoRunning ? <Spinner className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          Auto-proceed to verdict
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Parties & AI Honesty Notice */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]/30 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">Plaintiff / Client</p>
                      <p className="mt-0.5 text-sm font-medium text-ink">{activeCase.clientName}</p>
                      <p className="text-[11px] text-muted">Represented by Client&apos;s Lawyer</p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)]/40 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">Defence / Developer</p>
                      <p className="mt-0.5 text-sm font-medium text-ink">{activeCase.developerName}</p>
                      <p className="text-[11px] text-muted">Represented by Developer&apos;s Lawyer</p>
                    </div>
                    <div className="rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)]/45 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-faint">Bench &amp; Status</p>
                      <p className="mt-0.5 text-sm font-medium text-ink">Neutral AI Judge</p>
                      <p className="text-[11px] text-muted">{STAGE_LABELS[activeCase.currentStage - 1]}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-surface2/65 px-3.5 py-2 text-[11px] text-muted">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>{activeCase.aiNotice}</span>
                  </div>

                  {/* 7-Stage Stepper */}
                  <ol className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                    {STAGE_LABELS.map((label, idx) => {
                      const stageNum = idx + 1;
                      const reached = stageNum <= activeCase.currentStage;
                      const activeTurn = stageNum === activeCase.currentStage;
                      return (
                        <li key={label}>
                          <button
                            type="button"
                            onClick={() => advanceToStage(stageNum)}
                            className={`w-full rounded-xl border px-2 py-2 text-left text-[10px] font-medium transition-all ${
                              activeTurn
                                ? 'border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] text-accent-strong ring-1 ring-[color:var(--accent-line)]'
                                : reached
                                  ? 'border-[color:var(--ok-line)] bg-[color:var(--ok-bg)]/50 text-ink'
                                  : 'border-line bg-surface2/50 text-faint hover:text-ink'
                            }`}
                          >
                            {label}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>

                {/* Active Turn & Courtroom Dialogue Transcript */}
                <section className="space-y-3" aria-label="Courtroom proceedings">
                  {activeCase.turns
                    .filter((t) => t.stage <= activeCase.currentStage)
                    .map((turn) => {
                      const meta = ROLE_META[turn.speakerRole];
                      const isCurrent = turn.stage === activeCase.currentStage;
                      return (
                        <article
                          key={turn.id}
                          className={`fade-in rounded-[22px] border bg-surface p-5 transition-all ${meta.border} ${
                            isCurrent ? `ring-1 ring-[color:var(--accent-line)] ${meta.bg}` : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <RoleIcon role={turn.speakerRole} />
                              <span className={`chip ${meta.badge} !py-0.5 !text-[10px]`}>
                                Stage {turn.stage} · {turn.stageTitle}
                              </span>
                              <span className="text-xs font-medium text-ink">{turn.speakerName}</span>
                            </div>
                            {isCurrent && (
                              <span className="rounded-full bg-[var(--accent-tint)] px-2.5 py-0.5 text-[10px] font-semibold text-accent-strong">
                                Active turn
                              </span>
                            )}
                          </div>

                          <h3 className="mt-2.5 font-heading text-lg text-ink">{turn.headline}</h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-muted">{turn.statement}</p>

                          {turn.citedEvidenceIds.length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5">
                              <span className="text-[10px] font-medium uppercase tracking-wide text-faint">
                                Traceable evidence:
                              </span>
                              {turn.citedEvidenceIds.map((evId) => {
                                const ev = activeCase.evidence.find((item) => item.id === evId);
                                if (!ev) return null;
                                return (
                                  <button
                                    key={evId}
                                    type="button"
                                    onClick={() => setSelectedEvidenceId(evId)}
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                                      selectedEvidenceId === evId
                                        ? 'border-[color:var(--accent)] bg-[color:var(--accent-tint)] text-accent-strong'
                                        : 'border-line bg-surface2 text-ink hover:border-[color:var(--accent-line)]'
                                    }`}
                                  >
                                    <span className="font-mono text-[10px] font-semibold">[{ev.id}]</span>
                                    <span className="max-w-[14rem] truncate">{ev.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </article>
                      );
                    })}
                </section>

                {/* Interactive Cross-Examination / Judge Questions Input (Stages 5 & 6) */}
                {activeCase.currentStage >= 5 && (
                  <section className="interactive-card rounded-[22px] border border-[color:var(--accent-line)] bg-surface p-5">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-accent-strong" />
                      <h3 className="text-base font-medium text-ink">
                        Submit Cross-Examination Response or Supporting Exhibit
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Answer the Judge&apos;s bench question or admit an extra written message to re-examine the evidence and update the final verdict.
                    </p>
                    <form onSubmit={submitBenchResponse} className="mt-3.5 space-y-3">
                      <textarea
                        rows={2}
                        value={benchAnswer}
                        onChange={(e) => setBenchAnswer(e.target.value)}
                        placeholder="Answer the Judge's question or add counsel rebuttal context..."
                        className="textarea text-xs"
                      />
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          value={newExhibitTitle}
                          onChange={(e) => setNewExhibitTitle(e.target.value)}
                          placeholder="New exhibit title (optional)"
                          className="input text-xs"
                        />
                        <input
                          value={newExhibitText}
                          onChange={(e) => setNewExhibitText(e.target.value)}
                          placeholder="Verbatim quote or contract clause (optional)"
                          className="input text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={responding || (!benchAnswer.trim() && !newExhibitText.trim())}
                        className="btn btn-primary btn-sm"
                      >
                        {responding ? <Spinner className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                        Admit to record &amp; deliver verdict
                      </button>
                    </form>
                  </section>
                )}

                {/* Evidence Bench & Source Statement Inspector (Stage >= 4) */}
                {activeCase.currentStage >= 4 && (
                  <section className="interactive-card rounded-[22px] border border-line bg-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-accent" />
                        <h3 className="text-base font-medium text-ink">
                          Evidence Examination Bench ({activeCase.evidence.length})
                        </h3>
                      </div>
                      <DropdownSelect<CourtroomEvidenceClass | 'all'>
                        value={evidenceFilter}
                        onChange={setEvidenceFilter}
                        ariaLabel="Filter evidence by classification"
                        size="sm"
                        autoWidth
                        align="right"
                        menuMinWidth={240}
                        options={[
                          { value: 'all', label: 'All classifications', badge: `${activeCase.evidence.length}` },
                          { value: 'Explicitly promised', label: 'Explicitly promised', dotColor: '#3f8f5f' },
                          { value: 'Implied', label: 'Implied', dotColor: '#8d6cc9' },
                          { value: 'Mentioned but unconfirmed', label: 'Mentioned but unconfirmed', dotColor: '#c98a32' },
                          { value: 'Out of scope', label: 'Out of scope', dotColor: '#8d8898' },
                          { value: 'Contradictory', label: 'Contradictory', dotColor: '#c94a59' },
                          { value: 'Insufficient evidence', label: 'Insufficient evidence', dotColor: '#6f6a7a' },
                        ]}
                      />
                    </div>

                    {selectedEvidence && (
                      <div className="mt-4 rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]/35 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-accent-strong">
                            Source Viewer · [{selectedEvidence.id}] {selectedEvidence.sourceTitle}
                          </span>
                          <span className={`chip ${CLASS_CHIP[selectedEvidence.classification]} !py-0.5 !text-[10px]`}>
                            {selectedEvidence.classification}
                          </span>
                        </div>
                        <pre className="font-doc mt-2 whitespace-pre-wrap text-xs leading-relaxed text-ink">
                          {selectedEvidence.excerpt}
                        </pre>
                        {selectedEvidence.timestamp && (
                          <p className="mt-1.5 text-[10px] text-faint">Recorded: {formatDate(selectedEvidence.timestamp)}</p>
                        )}
                      </div>
                    )}

                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {filteredEvidence.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvidenceId(ev.id)}
                          className={`rounded-xl border p-3 text-left transition-colors ${
                            selectedEvidenceId === ev.id
                              ? 'border-[color:var(--accent)] bg-[color:var(--accent-tint)]/30'
                              : 'border-line bg-surface2/55 hover:border-linestrong'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-accent-strong">[{ev.id}]</span>
                            <span className={`chip ${CLASS_CHIP[ev.classification]} !py-0 !text-[9px]`}>
                              {ev.classification}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-medium text-ink">{ev.label}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{ev.excerpt}</p>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Final Structured Verdict Card (Stage 7) */}
                {activeCase.currentStage >= 7 && activeCase.verdict && (
                  <section
                    aria-label="Final Verdict"
                    className="interactive-card reveal rounded-[24px] border-2 border-[color:var(--accent-line)] bg-surface p-6 shadow-[var(--shadow-soft)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                      <div>
                        <p className="eyebrow !text-accent-strong">Neutral Judge · Final Scope Assessment</p>
                        <h3 className="mt-1.5 font-heading text-2xl text-ink">{activeCase.verdict.outcome}</h3>
                      </div>
                      <div className="rounded-xl border border-line bg-surface2 px-4 py-2 text-right">
                        <p className="text-[10px] uppercase tracking-wide text-faint">Confidence</p>
                        <p className="font-mono text-lg font-semibold text-ink">
                          {activeCase.verdict.confidenceLevel} ({activeCase.verdict.confidencePercent}%)
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-ink">{activeCase.verdict.summaryOfDispute}</p>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)]/25 p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-accent-strong">
                          Client&apos;s strongest arguments
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink">
                          {activeCase.verdict.clientStrongestArguments.map((arg, i) => (
                            <li key={i}>• {arg}</li>
                          ))}
                        </ul>
                        {activeCase.verdict.supportingEvidenceClient.length > 0 && (
                          <p className="mt-2.5 text-[11px] text-muted">
                            <strong>Evidence:</strong> {activeCase.verdict.supportingEvidenceClient.join('; ')}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)]/35 p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ok-ink)]">
                          Developer&apos;s strongest arguments
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink">
                          {activeCase.verdict.developerStrongestArguments.map((arg, i) => (
                            <li key={i}>• {arg}</li>
                          ))}
                        </ul>
                        {activeCase.verdict.supportingEvidenceDeveloper.length > 0 && (
                          <p className="mt-2.5 text-[11px] text-muted">
                            <strong>Evidence:</strong> {activeCase.verdict.supportingEvidenceDeveloper.join('; ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-line bg-surface2/60 p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Missing or unclear requirements
                        </h4>
                        {activeCase.verdict.missingOrUnclearRequirements.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-xs text-ink">
                            {activeCase.verdict.missingOrUnclearRequirements.map((item, i) => (
                              <li key={i}>• {item}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-faint">None flagged around this disputed feature.</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-line bg-surface2/60 p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Contradictions identified
                        </h4>
                        {activeCase.verdict.contradictionsIdentified.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-xs text-ink">
                            {activeCase.verdict.contradictionsIdentified.map((item, i) => (
                              <li key={i}>• {item}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-faint">No direct factual contradictions detected across records.</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 space-y-3 rounded-xl border border-line bg-surface2/75 p-4 text-xs leading-relaxed">
                      <div>
                        <p className="font-semibold text-ink">Final assessment &amp; confidence reasoning</p>
                        <p className="mt-1 text-muted">{activeCase.verdict.finalAssessment}</p>
                      </div>
                      <div className="border-t border-line pt-2.5">
                        <p className="font-semibold text-ink">Recommended resolution</p>
                        <p className="mt-1 text-muted">{activeCase.verdict.recommendedResolution}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)]/60 px-3.5 py-2.5 text-[11px] text-[color:var(--warn-ink)]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{activeCase.verdict.disclaimer}</span>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteCase(deleteTarget);
        }}
        title="Delete courtroom case?"
        description="This permanently removes the dispute simulation, evidence log, and verdict report."
        itemName={deleteTarget?.caseTitle}
        consequence="All recorded courtroom turns and the judge verdict for this case will be removed. This cannot be undone."
        confirmLabel="Delete case"
        cancelLabel="Keep case"
      />
    </div>
  );
}
