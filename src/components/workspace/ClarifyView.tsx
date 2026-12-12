import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  FileText,
  GitBranch,
  HelpCircle,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { detectRequirementDependencies } from '../../engine/dependencyDetector';
import { ConfirmDeleteModal, DropdownSelect } from '../ui';
import { ProjectPassport } from './ProjectPassport';
import type {
  AnalysisResult,
  ConfirmedRequirement,
  MissingDecision,
  RequirementCategory,
  UnclearRequirement,
} from '../../types';

interface ClarifyViewProps {
  projectTitle?: string;
  analysis: AnalysisResult;
  activeId: string | null;
  justAnalyzed?: boolean;
  onActiveChange: (id: string | null) => void;
  onUpdateConfirmed: (item: ConfirmedRequirement) => void;
  onRemoveConfirmed: (id: string) => void;
  onAddConfirmed: (item: Omit<ConfirmedRequirement, 'id'>) => void;
  onRemoveUnclear: (id: string) => void;
  onAddUnclear: (item: Omit<UnclearRequirement, 'id'>) => void;
  onRemoveMissing: (id: string) => void;
  onAddMissing: (item: Omit<MissingDecision, 'id'>) => void;
}

const CATEGORIES: RequirementCategory[] = [
  'Pages',
  'Features',
  'Content',
  'Deadline',
  'Budget',
  'Responsibilities',
  'Constraints',
];

type Segment = { text: string; kind: 'plain' | 'confirmed' | 'unclear'; refId?: string };

function buildSegments(analysis: AnalysisResult): Segment[] {
  const text = analysis.originalRequest;
  const markers: { start: number; end: number; kind: 'confirmed' | 'unclear'; refId: string }[] = [];

  for (const item of analysis.unclear) {
    if (item.startIndex >= 0 && item.endIndex > item.startIndex) {
      markers.push({ start: item.startIndex, end: item.endIndex, kind: 'unclear', refId: item.id });
    }
  }
  for (const item of analysis.confirmed) {
    if (item.startIndex < 0 || item.endIndex <= item.startIndex) continue;
    const overlaps = markers.some((marker) => !(item.endIndex <= marker.start || item.startIndex >= marker.end));
    if (!overlaps) {
      markers.push({ start: item.startIndex, end: item.endIndex, kind: 'confirmed', refId: item.id });
    }
  }

  markers.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let cursor = 0;
  for (const marker of markers) {
    if (marker.start > cursor) out.push({ text: text.slice(cursor, marker.start), kind: 'plain' });
    out.push({ text: text.slice(marker.start, marker.end), kind: marker.kind, refId: marker.refId });
    cursor = marker.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), kind: 'plain' });
  return out;
}

export function ClarifyView({
  projectTitle,
  analysis,
  activeId,
  justAnalyzed = false,
  onActiveChange,
  onUpdateConfirmed,
  onRemoveConfirmed,
  onAddConfirmed,
  onRemoveUnclear,
  onAddUnclear,
  onRemoveMissing,
  onAddMissing,
}: ClarifyViewProps) {
  const [form, setForm] = useState<'confirmed' | 'unclear' | 'missing' | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RequirementCategory>('Features');
  const [quote, setQuote] = useState('');
  const [phrase, setPhrase] = useState('');
  const [question, setQuestion] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [openBuckets, setOpenBuckets] = useState<Record<'confirmed' | 'unclear' | 'missing' | 'dependencies', boolean>>({
    confirmed: true,
    unclear: true,
    missing: true,
    dependencies: true,
  });
  const [extractSeq, setExtractSeq] = useState<number>(() => (justAnalyzed ? 1 : 0));
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'confirmed' | 'unclear' | 'missing';
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (justAnalyzed) setExtractSeq((prev) => prev + 1);
  }, [justAnalyzed, analysis.originalRequest]);

  const toggleBucket = (bucket: 'confirmed' | 'unclear' | 'missing' | 'dependencies') => {
    setOpenBuckets((prev) => ({ ...prev, [bucket]: !prev[bucket] }));
  };

  const segments = useMemo(() => buildSegments(analysis), [analysis]);
  const dependencies = useMemo(
    () =>
      analysis.dependencies ??
      detectRequirementDependencies(
        analysis.confirmed,
        analysis.unclear,
        analysis.missing,
        analysis.originalRequest,
      ),
    [analysis],
  );
  const metDepCount = dependencies.filter((dep) => dep.status === 'satisfied').length;
  const unclearDepCount = dependencies.filter((dep) => dep.status === 'unclear').length;
  const missingDepCount = dependencies.filter((dep) => dep.status === 'missing').length;
  const unmetDepCount = unclearDepCount + missingDepCount;
  const depPercent = dependencies.length === 0 ? 100 : Math.round((metDepCount / dependencies.length) * 100);
  const missingTopicsLower = useMemo(
    () => new Set(analysis.missing.map((item) => item.topic.toLowerCase())),
    [analysis.missing],
  );
  const activePhrase = useMemo(() => {
    if (!activeId) return null;
    const confirmed = analysis.confirmed.find((item) => item.id === activeId);
    if (confirmed) return { label: confirmed.title, quote: confirmed.quote, kind: 'Confirmed' };
    const unclear = analysis.unclear.find((item) => item.id === activeId);
    if (unclear) return { label: unclear.phrase, quote: unclear.phrase, kind: 'Unclear' };
    const missing = analysis.missing.find((item) => item.id === activeId);
    if (missing) return { label: missing.topic, quote: null, kind: 'Missing from the message' };
    return null;
  }, [activeId, analysis]);

  const resetForm = () => {
    setForm(null);
    setTitle('');
    setQuote('');
    setPhrase('');
    setQuestion('');
    setTopic('');
    setDescription('');
  };

  const submitConfirmed = () => {
    if (!title.trim()) return;
    const q = quote.trim();
    const lower = analysis.originalRequest.toLowerCase();
    const index = q ? lower.indexOf(q.toLowerCase()) : -1;
    onAddConfirmed({
      title: title.trim(),
      category,
      quote: index >= 0 ? analysis.originalRequest.slice(index, index + q.length) : q,
      startIndex: index,
      endIndex: index >= 0 ? index + q.length : -1,
      isManual: true,
    });
    resetForm();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Source of truth (Split Reveal Left) */}
      <aside className="split-reveal-left min-w-0 lg:col-span-4">
        <div className="lg:sticky lg:top-24">
          <div className="interactive-card reveal overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <FileText className="h-3.5 w-3.5 text-accent" /> Original request
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExtractSeq((prev) => prev + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2 px-2 py-0.5 text-[10px] font-medium text-muted transition-colors hover:border-[color:var(--accent-line)] hover:text-ink"
                  title="Replay source text extraction highlight sweep"
                >
                  <RotateCcw className="h-2.5 w-2.5" /> Replay extract
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface2/55 px-4 py-2 text-[10px]">
              <span className="inline-flex items-center gap-1 font-medium text-accent-strong">
                <Sparkles className="h-3 w-3" /> Smart trace:
              </span>
              <span className="chip chip-ok !py-0 !text-[9.5px]">{analysis.confirmed.length} stated</span>
              <span className="chip chip-warn !py-0 !text-[9.5px]">{analysis.unclear.length} uncertain</span>
              <span className="chip chip-alert !py-0 !text-[9.5px]">{analysis.missing.length} missing</span>
              <span className="chip !py-0 !text-[9.5px]">{analysis.questions.length} ask</span>
              <span className="chip !py-0 !text-[9.5px]">{analysis.deliverables.length} deliverables</span>
            </div>

            <div className="max-h-[19rem] overflow-y-auto px-4 py-4">
              <p key={extractSeq} className="font-doc text-[13px] leading-[1.9] text-ink">
                {(() => {
                  let highlightIdx = 0;
                  return segments.map((segment, index) =>
                    segment.kind === 'plain' ? (
                      <span key={index}>{segment.text}</span>
                    ) : (
                      <button
                        key={index}
                        type="button"
                        onClick={() => onActiveChange(segment.refId ?? null)}
                        aria-pressed={activeId === segment.refId}
                        style={{ '--extract-idx': highlightIdx++ } as CSSProperties}
                        className={`rounded-[3px] px-0.5 text-left transition-colors ${
                          extractSeq > 0 ? 'mark-extract-sweep ' : ''
                        }${
                          activeId === segment.refId
                            ? 'mark-active'
                            : segment.kind === 'confirmed'
                              ? 'mark-confirmed'
                              : 'mark-unclear'
                        }`}
                      >
                        {segment.text}
                      </button>
                    ),
                  );
                })()}
              </p>
            </div>

            <div className="border-t border-line px-4 py-3">
              {activePhrase ? (
                <div key={activeId ?? 'active'} className="fade-in">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`chip !py-0.5 !text-[9.5px] uppercase tracking-wide ${
                        activePhrase.kind === 'Confirmed'
                          ? 'chip-ok'
                          : activePhrase.kind === 'Unclear'
                            ? 'chip-warn'
                            : 'chip-alert'
                      }`}
                    >
                      {activePhrase.kind === 'Confirmed'
                        ? 'Explicitly stated'
                        : activePhrase.kind === 'Unclear'
                          ? 'Inferred / unclear'
                          : 'Missing from request'}
                    </span>
                    <svg width="40" height="10" viewBox="0 0 40 10" fill="none" className="hidden sm:block" aria-hidden="true">
                      <line
                        x1="0"
                        y1="5"
                        x2="34"
                        y2="5"
                        stroke="var(--accent-strong)"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        data-active="true"
                        className="svg-path-connector"
                      />
                      <circle cx="36" cy="5" r="2.2" fill="var(--accent-strong)" />
                    </svg>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-ink">{activePhrase.label}</p>
                  {activePhrase.quote && (
                    <p className="font-mono mt-1 text-[11px] leading-relaxed text-muted">“{activePhrase.quote}”</p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] leading-relaxed text-faint">
                  Select any requirement or highlighted phrase to trace it back to the client&apos;s exact words.
                </p>
              )}
            </div>
          </div>

          <div className="interactive-card reveal reveal-2 mt-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Clarity score</span>
              <span className="font-mono font-semibold text-ink">{analysis.clarityScore}/100</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface2">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-700"
                style={{ width: `${analysis.clarityScore}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-[color:var(--ok-bg)] py-1.5">
                <p className="font-mono text-sm font-semibold text-[color:var(--ok-ink)]">{analysis.confirmed.length}</p>
                <p className="text-[9px] uppercase tracking-wide text-[color:var(--ok-ink)]/80">Confirmed</p>
              </div>
              <div className="rounded-lg bg-[color:var(--warn-bg)] py-1.5">
                <p className="font-mono text-sm font-semibold text-[color:var(--warn-ink)]">{analysis.unclear.length}</p>
                <p className="text-[9px] uppercase tracking-wide text-[color:var(--warn-ink)]/80">Unclear</p>
              </div>
              <div className="rounded-lg bg-[color:var(--alert-bg)] py-1.5">
                <p className="font-mono text-sm font-semibold text-[color:var(--alert-ink)]">{analysis.missing.length}</p>
                <p className="text-[9px] uppercase tracking-wide text-[color:var(--alert-ink)]/80">Missing</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Three statuses (Split Reveal Right + Accordion Morph) */}
      <div className="split-reveal-right min-w-0 space-y-4 lg:col-span-8">
        <section className="interactive-card reveal rounded-2xl border border-[color:var(--ok-line)] bg-surface overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] px-4 py-3">
            <button
              type="button"
              onClick={() => toggleBucket('confirmed')}
              aria-expanded={openBuckets.confirmed}
              aria-label="Toggle Confirmed requirements"
              className="flex items-center gap-2 text-left"
            >
              <Check className="h-4 w-4 text-[color:var(--ok-ink)]" />
              <h2 className="text-sm font-medium text-[color:var(--ok-ink)]">Confirmed</h2>
              <span className="rounded-full bg-surface/60 px-2 py-0.5 text-[10px] font-semibold text-[color:var(--ok-ink)]">
                {analysis.confirmed.length}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[color:var(--ok-ink)]/80 transition-transform duration-200 ${
                  openBuckets.confirmed ? 'rotate-180' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!openBuckets.confirmed) setOpenBuckets((prev) => ({ ...prev, confirmed: true }));
                setForm(form === 'confirmed' ? null : 'confirmed');
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[color:var(--ok-line)] bg-surface/70 px-2.5 py-1 text-[11px] font-medium text-[color:var(--ok-ink)]"
            >
              {form === 'confirmed' ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              {form === 'confirmed' ? 'Close' : 'Add'}
            </button>
          </header>

          <div className="accordion-grid" data-open={openBuckets.confirmed ? 'true' : 'false'}>
            <div className="accordion-inner">
              <p className="px-4 pt-3 text-[11px] text-muted">
                Everything here was explicitly written by the client. Quotes are never invented.
              </p>

              {form === 'confirmed' && (
                <div className="mx-4 mt-3 space-y-2 rounded-xl border border-[color:var(--ok-line)] bg-[color:var(--ok-bg)] p-3">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Requirement title"
                      className="input !py-1.5 text-xs sm:col-span-2"
                      aria-label="Requirement title"
                    />
                    <DropdownSelect<RequirementCategory>
                      value={category}
                      onChange={setCategory}
                      ariaLabel="Requirement category"
                      size="sm"
                      options={CATEGORIES.map((item) => ({ value: item, label: item }))}
                    />
                  </div>
                  <input
                    value={quote}
                    onChange={(event) => setQuote(event.target.value)}
                    placeholder="Supporting quote from the client (optional, but preferred)"
                    className="input !py-1.5 font-mono text-xs"
                    aria-label="Supporting quote"
                  />
                  <div className="flex justify-end">
                    <button type="button" onClick={submitConfirmed} disabled={!title.trim()} className="btn btn-primary btn-sm !py-1.5">
                      Add confirmed item
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-2 p-4 sm:grid-cols-2">
                {analysis.confirmed.length === 0 && (
                  <p className="col-span-2 py-3 text-center text-xs text-faint">No explicit requirements were found.</p>
                )}
                {analysis.confirmed.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => onActiveChange(item.id)}
                    style={{ '--stagger-index': idx } as CSSProperties}
                    className={`stagger-item spring-interactive group cursor-pointer rounded-xl border bg-surface p-3 ${
                      activeId === item.id ? 'border-[color:var(--ok-dot)] ring-1 ring-[color:var(--ok-dot)]' : 'border-line hover:border-[color:var(--ok-line)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="chip chip-ok !py-0.5 !text-[10px]">{item.category}</span>
                    {item.isManual && <span className="chip !py-0.5 !text-[9px]">added by you</span>}
                  </div>
                  <div className="flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      aria-label={`Edit ${item.title}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setEditingId(item.id);
                        setEditTitle(item.title);
                      }}
                      className="rounded p-1 text-faint hover:text-ink"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.title}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeleteTarget({ kind: 'confirmed', id: item.id, label: item.title });
                      }}
                      className="rounded p-1 text-faint hover:text-alert"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {editingId === item.id ? (
                  <div className="mt-2 flex items-center gap-1.5" onClick={(event) => event.stopPropagation()}>
                    <input
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                      className="input !py-1 text-xs"
                      aria-label="Edit requirement title"
                    />
                    <button
                      type="button"
                      className="rounded bg-[var(--accent-strong)] p-1.5 text-[var(--on-accent)]"
                      aria-label="Save requirement"
                      onClick={() => {
                        if (editTitle.trim()) onUpdateConfirmed({ ...item, title: editTitle.trim() });
                        setEditingId(null);
                      }}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink">{item.title}</p>
                )}

                <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-relaxed text-[color:var(--ok-ink)]">
                  <Quote className="mt-0.5 h-2.5 w-2.5 shrink-0" />
                  <span className="font-mono">{item.quote ? `“${item.quote}”` : 'Added manually by you'}</span>
                </p>
              </div>
            ))}
              </div>
            </div>
          </div>
        </section>

        <section className="interactive-card reveal reveal-2 rounded-2xl border border-[color:var(--warn-line)] bg-surface overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] px-4 py-3">
            <button
              type="button"
              onClick={() => toggleBucket('unclear')}
              aria-expanded={openBuckets.unclear}
              aria-label="Toggle Unclear requirements"
              className="flex items-center gap-2 text-left"
            >
              <HelpCircle className="h-4 w-4 text-[color:var(--warn-ink)]" />
              <h2 className="text-sm font-medium text-[color:var(--warn-ink)]">Unclear</h2>
              <span className="rounded-full bg-surface/60 px-2 py-0.5 text-[10px] font-semibold text-[color:var(--warn-ink)]">
                {analysis.unclear.length}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[color:var(--warn-ink)]/80 transition-transform duration-200 ${
                  openBuckets.unclear ? 'rotate-180' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!openBuckets.unclear) setOpenBuckets((prev) => ({ ...prev, unclear: true }));
                setForm(form === 'unclear' ? null : 'unclear');
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[color:var(--warn-line)] bg-surface/70 px-2.5 py-1 text-[11px] font-medium text-[color:var(--warn-ink)]"
            >
              {form === 'unclear' ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              {form === 'unclear' ? 'Close' : 'Add'}
            </button>
          </header>
          <div className="accordion-grid" data-open={openBuckets.unclear ? 'true' : 'false'}>
            <div className="accordion-inner">
              <p className="px-4 pt-3 text-[11px] text-muted">Mentioned, but not specific enough to build without guessing.</p>

          {form === 'unclear' && (
            <div className="mx-4 mt-3 space-y-2 rounded-xl border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] p-3">
              <input
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                placeholder="The unclear phrase"
                className="input !py-1.5 text-xs"
                aria-label="Unclear phrase"
              />
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What should be asked to clarify it?"
                className="input !py-1.5 text-xs"
                aria-label="Clarifying question"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!phrase.trim() || !question.trim()}
                  onClick={() => {
                    onAddUnclear({
                      phrase: phrase.trim(),
                      whyUnclear: 'Added by you as needing a clearer definition.',
                      clarificationNeeded: question.trim(),
                      startIndex: -1,
                      endIndex: -1,
                      isManual: true,
                    });
                    resetForm();
                  }}
                  className="btn btn-primary btn-sm !py-1.5"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {analysis.unclear.length === 0 && (
              <p className="col-span-2 py-3 text-center text-xs text-faint">No ambiguity detected.</p>
            )}
            {analysis.unclear.map((item, idx) => (
              <div
                key={item.id}
                onClick={() => onActiveChange(item.id)}
                style={{ '--stagger-index': idx } as CSSProperties}
                className={`stagger-item spring-interactive group cursor-pointer rounded-xl border bg-surface p-3 ${
                  activeId === item.id ? 'border-[color:var(--warn-dot)] ring-1 ring-[color:var(--warn-dot)]' : 'border-line hover:border-[color:var(--warn-line)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="chip chip-warn max-w-full break-words font-mono !py-0.5 !text-[10px]">“{item.phrase}”</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.phrase}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setDeleteTarget({ kind: 'unclear', id: item.id, label: item.phrase });
                    }}
                    className="rounded p-1 text-faint opacity-100 transition-opacity hover:text-alert sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">{item.whyUnclear}</p>
                <p className="mt-2 rounded-md bg-[color:var(--warn-bg)] px-2 py-1.5 text-[11px] leading-snug text-[color:var(--warn-ink)]">
                  <span className="font-semibold">Ask: </span>
                  {item.clarificationNeeded}
                </p>
              </div>
            ))}
              </div>
            </div>
          </div>
        </section>

        <section className="interactive-card reveal reveal-3 rounded-2xl border border-[color:var(--alert-line)] bg-surface overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] px-4 py-3">
            <button
              type="button"
              onClick={() => toggleBucket('missing')}
              aria-expanded={openBuckets.missing}
              aria-label="Toggle Missing decisions"
              className="flex items-center gap-2 text-left"
            >
              <CircleAlert className="h-4 w-4 text-[color:var(--alert-ink)]" />
              <h2 className="text-sm font-medium text-[color:var(--alert-ink)]">Missing</h2>
              <span className="rounded-full bg-surface/60 px-2 py-0.5 text-[10px] font-semibold text-[color:var(--alert-ink)]">
                {analysis.missing.length}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[color:var(--alert-ink)]/80 transition-transform duration-200 ${
                  openBuckets.missing ? 'rotate-180' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!openBuckets.missing) setOpenBuckets((prev) => ({ ...prev, missing: true }));
                setForm(form === 'missing' ? null : 'missing');
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[color:var(--alert-line)] bg-surface/70 px-2.5 py-1 text-[11px] font-medium text-[color:var(--alert-ink)]"
            >
              {form === 'missing' ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
              {form === 'missing' ? 'Close' : 'Add'}
            </button>
          </header>
          <div className="accordion-grid" data-open={openBuckets.missing ? 'true' : 'false'}>
            <div className="accordion-inner">
              <p className="px-4 pt-3 text-[11px] text-muted">Decisions the message never addressed. These stay open until the client answers.</p>

          {form === 'missing' && (
            <div className="mx-4 mt-3 space-y-2 rounded-xl border border-[color:var(--alert-line)] bg-[color:var(--alert-bg)] p-3">
              <input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="Missing decision topic"
                className="input !py-1.5 text-xs"
                aria-label="Missing decision topic"
              />
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Why it matters"
                className="input !py-1.5 text-xs"
                aria-label="Why it matters"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!topic.trim()}
                  onClick={() => {
                    onAddMissing({
                      topic: topic.trim(),
                      category: 'Scope',
                      description: description.trim() || 'Not mentioned in the client request.',
                      impact: 'Needs client confirmation before the scope can be locked.',
                      isManual: true,
                    });
                    resetForm();
                  }}
                  className="btn btn-primary btn-sm !py-1.5"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {analysis.missing.length === 0 && (
              <p className="col-span-2 py-3 text-center text-xs text-faint">No missing decisions remain.</p>
            )}
            {analysis.missing.map((item, idx) => (
              <div
                key={item.id}
                onClick={() => onActiveChange(item.id)}
                style={{ '--stagger-index': idx } as CSSProperties}
                className={`stagger-item spring-interactive group cursor-pointer rounded-xl border bg-surface p-3 ${
                  activeId === item.id ? 'border-[color:var(--alert-dot)] ring-1 ring-[color:var(--alert-dot)]' : 'border-line hover:border-[color:var(--alert-line)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="chip chip-alert !py-0.5 !text-[10px] uppercase tracking-wide">{item.category}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.topic}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setDeleteTarget({ kind: 'missing', id: item.id, label: item.topic });
                    }}
                    className="rounded p-1 text-faint opacity-100 transition-opacity hover:text-alert sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink">{item.topic}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.description}</p>
                <p className="mt-1.5 text-[10px] leading-relaxed text-[color:var(--alert-ink)]">Impact: {item.impact}</p>
              </div>
            ))}
              </div>
            </div>
          </div>
        </section>

        <ProjectPassport
          projectTitle={projectTitle || 'Untitled project'}
          analysis={analysis}
          dependencies={dependencies}
        />

        <section className="interactive-card reveal reveal-4 rounded-2xl border border-[color:var(--accent-line)] bg-surface overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] px-4 py-3">
            <button
              type="button"
              onClick={() => toggleBucket('dependencies')}
              aria-expanded={openBuckets.dependencies}
              aria-label="Toggle Requirement dependencies"
              className="flex items-center gap-2 text-left"
            >
              <GitBranch className="h-4 w-4 text-accent-strong" />
              <h2 className="text-sm font-medium text-ink">Requirement dependencies</h2>
              <span className="rounded-full bg-surface/75 px-2 py-0.5 text-[10px] font-semibold text-accent-strong">
                {dependencies.length}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-muted transition-transform duration-200 ${
                  openBuckets.dependencies ? 'rotate-180' : ''
                }`}
              />
            </button>
            {dependencies.length > 0 && (
              <span className={`chip !py-0.5 !text-[10px] ${unmetDepCount > 0 ? 'chip-warn' : 'chip-ok'}`}>
                {unmetDepCount > 0 ? `${unmetDepCount} need attention` : 'All prerequisites met'}
              </span>
            )}
          </header>
          <div className="accordion-grid" data-open={openBuckets.dependencies ? 'true' : 'false'}>
            <div className="accordion-inner">
              <p className="px-4 pt-3 text-[11px] text-muted">
                Downstream technical, content, and compliance prerequisites implied by confirmed requirements.
              </p>

          {dependencies.length > 0 && (
            <div className="mx-4 mt-3 rounded-xl border border-line bg-surface2/75 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-ink">Dependency resolution progress</span>
                <span className="font-mono text-muted">
                  {depPercent}% met ({metDepCount} met · {unclearDepCount} unclear · {missingDepCount} missing)
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Dependency resolution progress"
                aria-valuenow={depPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-surface"
              >
                {metDepCount > 0 && (
                  <div
                    className="h-full bg-[var(--ok-dot)] transition-[width] duration-500"
                    style={{ width: `${(metDepCount / dependencies.length) * 100}%` }}
                    title={`Met: ${metDepCount}`}
                  />
                )}
                {unclearDepCount > 0 && (
                  <div
                    className="h-full bg-[var(--warn-dot)] transition-[width] duration-500"
                    style={{ width: `${(unclearDepCount / dependencies.length) * 100}%` }}
                    title={`Needs clarity: ${unclearDepCount}`}
                  />
                )}
                {missingDepCount > 0 && (
                  <div
                    className="h-full bg-[var(--alert-dot)] transition-[width] duration-500"
                    style={{ width: `${(missingDepCount / dependencies.length) * 100}%` }}
                    title={`Missing: ${missingDepCount}`}
                  />
                )}
              </div>
            </div>
          )}

          <div className="grid gap-2.5 p-4 sm:grid-cols-2">
            {dependencies.length === 0 && (
              <p className="col-span-2 py-3 text-center text-xs text-faint">
                No hidden requirement dependencies detected for this scope yet.
              </p>
            )}
            {dependencies.map((dep) => {
              const alreadyMissing = missingTopicsLower.has(dep.dependsOn.toLowerCase());
              const statusChip =
                dep.status === 'satisfied'
                  ? { cls: 'chip-ok', label: 'Met' }
                  : dep.status === 'unclear'
                    ? { cls: 'chip-warn', label: 'Needs clarity' }
                    : { cls: 'chip-alert', label: 'Unmet' };
              return (
                <div key={dep.id} className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`chip ${statusChip.cls} !py-0.5 !text-[10px] uppercase tracking-wide`}>
                      {statusChip.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wide text-faint">
                      {dep.severity}
                    </span>
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink">
                    <span>{dep.sourceRequirement}</span>
                    <ArrowRight className="h-3 w-3 text-accent" />
                    <span className="text-accent-strong">{dep.dependsOn}</span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{dep.reason}</p>
                  {dep.suggestedQuestion && (
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                      <span className="text-[10px] leading-snug text-faint">Ask: {dep.suggestedQuestion}</span>
                      {!alreadyMissing && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddMissing({
                              topic: dep.dependsOn,
                              category: 'Scope',
                              description: dep.reason,
                              impact: `Required by ${dep.sourceRequirement}.`,
                              isManual: true,
                            })
                          }
                          className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] font-medium text-accent-strong transition-colors hover:border-[color:var(--accent-line)] hover:bg-accent-tint"
                        >
                          + Flag missing
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
              </div>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'confirmed') onRemoveConfirmed(deleteTarget.id);
          else if (deleteTarget.kind === 'unclear') onRemoveUnclear(deleteTarget.id);
          else onRemoveMissing(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title={
          deleteTarget?.kind === 'confirmed'
            ? 'Remove confirmed requirement?'
            : deleteTarget?.kind === 'unclear'
              ? 'Remove unclear item?'
              : 'Remove missing decision?'
        }
        description="This updates the extracted scope breakdown and regenerates client clarification counts."
        itemName={deleteTarget?.label}
        consequence="You can add this item back manually or re-analyze the original request at any time."
        confirmLabel="Remove item"
        cancelLabel="Keep item"
      />
    </div>
  );
}
