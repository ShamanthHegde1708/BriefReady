import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import type { AnalysisResult, BriefSection, DeliverableItem } from '../../types';
import { shouldSimplifyMotion } from '../../lib/motion';
import { AnimatedCheck, AnimatedTabBar, MorphIcon } from '../MotionPrimitives';
import { ChangeRequestPanel } from './ChangeRequestPanel';
import { ConfirmDeleteModal, DropdownSelect } from '../ui';
import { ProjectPassport } from './ProjectPassport';
import { copyTextToClipboard } from '../../utils/clipboard';
import { downloadTextFile, formatBriefAsText } from '../../utils/export';
import { useToast } from '../../lib/toast';
import { relativeTime } from '../../lib/format';

interface PrepareViewProps {
  title: string;
  onTitleChange: (value: string) => void;
  sections: BriefSection[];
  originalSections: BriefSection[];
  onChangeSections: (sections: BriefSection[]) => void;
  onRestore: () => void;
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
  onChangeDeliverables: (items: DeliverableItem[]) => void;
  onChangePending: (items: DeliverableItem[]) => void;
  updatedAt: string | null;
  saving: boolean;
  analysis?: AnalysisResult | null;
  animateTyping?: boolean;
  onMergeChangeRequest?: (changeText: string) => void;
}

let sectionCounter = 0;

export function PrepareView({
  title,
  onTitleChange,
  sections,
  originalSections,
  onChangeSections,
  onRestore,
  deliverables,
  pendingDeliverables,
  onChangeDeliverables,
  onChangePending,
  updatedAt,
  saving,
  analysis,
  animateTyping = false,
  onMergeChangeRequest,
}: PrepareViewProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<'brief' | 'checklist' | 'passport' | 'changes'>('brief');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editRow, setEditRow] = useState<string | null>(null);
  const [rowValue, setRowValue] = useState('');
  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [newPoint, setNewPoint] = useState('');
  const [copied, setCopied] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemTarget, setItemTarget] = useState<'confirmed' | 'pending'>('confirmed');
  const [openDeliverables, setOpenDeliverables] = useState(true);
  const [openPending, setOpenPending] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'section'; id: string; label: string }
    | { kind: 'point'; sectionId: string; itemIndex: number; label: string }
    | { kind: 'deliverable'; id: string; label: string }
    | { kind: 'pending'; id: string; label: string }
    | null
  >(null);

  const flatLineCounts = sections.map((sec) => sec.items.length);
  const totalLines = flatLineCounts.reduce((sum, count) => sum + count, 0);
  const [typingActive, setTypingActive] = useState<boolean>(() => Boolean(animateTyping && !shouldSimplifyMotion() && totalLines > 0));
  const [typedLineCount, setTypedLineCount] = useState<number>(() =>
    animateTyping && !shouldSimplifyMotion() && totalLines > 0 ? 1 : totalLines,
  );

  useEffect(() => {
    if (!typingActive) {
      setTypedLineCount(totalLines);
      return;
    }
    if (typedLineCount >= totalLines) {
      setTypingActive(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setTypedLineCount((prev) => Math.min(totalLines, prev + 1));
    }, 80);
    return () => window.clearTimeout(timer);
  }, [typingActive, typedLineCount, totalLines]);

  const skipTyping = () => {
    setTypingActive(false);
    setTypedLineCount(totalLines);
  };

  const reorderDeliverable = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= deliverables.length || to >= deliverables.length) return;
    const next = [...deliverables];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChangeDeliverables(next);
  };

  const originalItems = new Set(originalSections.flatMap((section) => section.items));
  const completed = deliverables.filter((item) => item.checked).length;
  const progress = deliverables.length === 0 ? 0 : Math.round((completed / deliverables.length) * 100);

  const mutate = (sectionId: string, fn: (section: BriefSection) => BriefSection) => {
    onChangeSections(sections.map((section) => (section.id === sectionId ? fn(section) : section)));
  };

  const move = (index: number, direction: -1 | 1) => {
    const next = [...sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChangeSections(next);
  };

  const addSection = () => {
    sectionCounter += 1;
    const id = `custom-${Date.now()}-${sectionCounter}`;
    onChangeSections([
      ...sections,
      {
        id,
        key: 'custom',
        number: String(sections.length + 1).padStart(2, '0'),
        title: 'New section',
        items: ['Add your first point'],
        emptyFallback: 'To be confirmed',
      },
    ]);
  };

  const copyBrief = async () => {
    const text = formatBriefAsText(sections);
    if (await copyTextToClipboard(text)) {
      setCopied(true);
      notify('Brief copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const exportBrief = () => {
    downloadTextFile(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'brief'}-brief.txt`, formatBriefAsText(sections));
    notify('Brief exported as a text file.');
  };

  const toggleDeliverable = (id: string) => {
    onChangeDeliverables(
      deliverables.map((item) =>
        item.id === id
          ? { ...item, checked: !item.checked, status: !item.checked ? 'Done' : 'Confirmed' }
          : item,
      ),
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AnimatedTabBar<'brief' | 'checklist' | 'passport' | 'changes'>
          ariaLabel="Prepare workspace views"
          asButtons
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'brief', label: 'Project brief', ariaLabel: 'Show project brief' },
            {
              id: 'checklist',
              label: 'Deliverables',
              ariaLabel: 'Show deliverables checklist',
              badge: <span className="ml-1.5 font-mono text-[10px] text-faint">{deliverables.length}</span>,
            },
            ...(analysis
              ? [
                  { id: 'passport' as const, label: 'Project passport', ariaLabel: 'Show project passport' },
                  { id: 'changes' as const, label: 'Change analyzer', ariaLabel: 'Show change request analyzer' },
                ]
              : []),
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-faint" aria-live="polite">
            {saving ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--warn-dot)]" /> Saving…
              </>
            ) : (
              <>
                <Check className="h-3 w-3 text-ok" /> {updatedAt ? `Saved ${relativeTime(updatedAt)}` : 'Saved automatically'}
              </>
            )}
          </span>
          <button type="button" onClick={onRestore} className="btn btn-ghost btn-sm">
            <RotateCcw className="h-3.5 w-3.5" /> Restore generated
          </button>
          <button type="button" onClick={copyBrief} className="btn btn-secondary btn-sm">
            <MorphIcon
              active={copied}
              inactive={<Copy className="h-3.5 w-3.5" />}
              activeIcon={<Check className="h-3.5 w-3.5 text-ok" />}
            />
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={exportBrief} className="btn btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {tab === 'brief' ? (
        <article className="interactive-card focus-spotlight tab-panel-enter reveal overflow-hidden rounded-[22px] border border-line bg-surface">
          <div className="border-b border-line bg-surface2/60 px-5 py-4 sm:px-8">
            <p className="eyebrow !text-[10px]">Project brief</p>
            <input
              value={title}
              onChange={(event) => onTitleChange(event.target.value)}
              aria-label="Project title"
              className="mt-1.5 w-full bg-transparent text-2xl text-ink outline-none placeholder:text-faint sm:text-3xl"
              style={{ fontFamily: 'var(--heading-font)' }}
              placeholder="Untitled project"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-faint">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3 w-3" /> Confirmed facts only
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--warn-dot)]" /> “To be confirmed” stays honest
              </span>
              {typingActive && (
                <span className="ml-auto inline-flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-medium text-accent-strong">
                    <Sparkles className="h-3 w-3 animate-pulse" />
                    Typing brief ({Math.min(typedLineCount, totalLines)}/{totalLines})
                    <span className="typing-caret" aria-hidden="true" />
                  </span>
                  <button
                    type="button"
                    onClick={skipTyping}
                    className="inline-flex items-center gap-1 rounded-full border border-[color:var(--alpha-border-strong)] bg-surface px-2.5 py-0.5 text-[10.5px] font-medium text-ink transition-colors hover:bg-accent-tint"
                  >
                    <SkipForward className="h-3 w-3" /> Skip animation
                  </button>
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-line px-5 sm:px-8">
            {sections.map((section, index) => {
              const linesBeforeSection = flatLineCounts
                .slice(0, index)
                .reduce((sum, count) => sum + count, 0);
              return (
              <section
                key={section.id}
                style={{ '--doc-index': index } as CSSProperties}
                className="doc-assemble-section group/section py-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-1 font-mono text-[11px] text-accent">{String(index + 1).padStart(2, '0')}</span>
                    {editingId === section.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={editValue}
                          onChange={(event) => setEditValue(event.target.value)}
                          aria-label="Section title"
                          className="input !py-1 text-sm !font-semibold"
                        />
                        <button
                          type="button"
                          aria-label="Save section title"
                          onClick={() => {
                            if (editValue.trim()) mutate(section.id, (item) => ({ ...item, title: editValue.trim() }));
                            setEditingId(null);
                          }}
                          className="rounded bg-[var(--accent-strong)] p-1.5 text-[var(--on-accent)]"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button type="button" aria-label="Cancel" onClick={() => setEditingId(null)} className="rounded border border-line p-1.5 text-muted">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedSections((prev) => ({
                              ...prev,
                              [section.id]: !prev[section.id],
                            }))
                          }
                          aria-expanded={!collapsedSections[section.id]}
                          aria-label={`Toggle ${section.title}`}
                          className="inline-flex items-center gap-1.5 text-left"
                        >
                          <h3 className="text-lg leading-tight text-ink">{section.title}</h3>
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-faint transition-transform duration-200 ${
                              collapsedSections[section.id] ? '' : 'rotate-180'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={`Rename ${section.title}`}
                          onClick={() => {
                            setEditingId(section.id);
                            setEditValue(section.title);
                          }}
                          className="rounded p-1 text-faint opacity-100 transition-opacity hover:text-ink sm:opacity-0 sm:group-hover/section:opacity-100 focus:opacity-100"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/section:opacity-100">
                    <button type="button" onClick={() => move(index, -1)} aria-label="Move section up" className="rounded p-1 text-faint hover:text-ink">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => move(index, 1)} aria-label="Move section down" className="rounded p-1 text-faint hover:text-ink">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${section.title}`}
                      onClick={() => setDeleteTarget({ kind: 'section', id: section.id, label: section.title })}
                      className="rounded p-1 text-faint hover:text-alert"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="accordion-grid" data-open={collapsedSections[section.id] ? 'false' : 'true'}>
                  <div className="accordion-inner">
                <ul className="mt-3 space-y-1.5 pl-7">
                  {section.items.map((item, itemIndex) => {
                    const globalLineIdx = linesBeforeSection + itemIndex;
                    const lineRevealed = !typingActive || globalLineIdx < typedLineCount;
                    const isActiveTypingLine = typingActive && globalLineIdx === typedLineCount - 1;
                    const rowKey = `${section.id}-${itemIndex}`;
                    const isTbd = item === section.emptyFallback || /^to be confirmed$/i.test(item);
                    const isUserAdded = !isTbd && !originalItems.has(item);
                    return (
                      <li
                        key={rowKey}
                        style={{ '--stagger-index': itemIndex } as CSSProperties}
                        className={`doc-assemble-item group/row flex items-start justify-between gap-2 rounded-lg px-2 py-1 transition-opacity duration-200 hover:bg-surface2/70 ${
                          lineRevealed ? 'opacity-100' : 'opacity-20'
                        }`}
                      >
                        {editRow === rowKey ? (
                          <div className="flex w-full items-center gap-1.5">
                            <input
                              value={rowValue}
                              onChange={(event) => setRowValue(event.target.value)}
                              className="input !py-1 text-sm"
                              aria-label="Edit brief point"
                            />
                            <button
                              type="button"
                              aria-label="Save point"
                              onClick={() => {
                                if (rowValue.trim()) {
                                  mutate(section.id, (current) => ({
                                    ...current,
                                    items: current.items.map((value, idx) => (idx === itemIndex ? rowValue.trim() : value)),
                                  }));
                                }
                                setEditRow(null);
                              }}
                              className="rounded bg-[var(--accent-strong)] p-1.5 text-[var(--on-accent)]"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="font-doc flex min-w-0 items-start gap-2.5 text-[13.5px] leading-relaxed">
                              <span className={`mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full ${isTbd ? 'bg-[var(--warn-dot)]' : isUserAdded ? 'bg-accent' : 'bg-[var(--ok-dot)]'}`} />
                              <span className={isTbd ? 'italic text-[color:var(--warn-ink)]' : 'text-ink'}>
                                {item}
                                {isActiveTypingLine && <span className="typing-caret" aria-hidden="true" />}
                                {isUserAdded && <span className="ml-2 align-middle text-[9px] uppercase tracking-wide text-faint">added by you</span>}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover/row:opacity-100 focus-within:opacity-100">
                              <button
                                type="button"
                                aria-label="Edit point"
                                onClick={() => {
                                  setEditRow(rowKey);
                                  setRowValue(isTbd ? '' : item);
                                }}
                                className="rounded p-1 text-faint hover:text-ink"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete point"
                                onClick={() =>
                                  setDeleteTarget({ kind: 'point', sectionId: section.id, itemIndex, label: item })
                                }
                                className="rounded p-1 text-faint hover:text-alert"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {addingTo === section.id ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
                    <input
                      value={newPoint}
                      onChange={(event) => setNewPoint(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && newPoint.trim()) {
                          mutate(section.id, (current) => ({
                            ...current,
                            items: [...current.items.filter((value) => value !== current.emptyFallback), newPoint.trim()],
                          }));
                          setNewPoint('');
                          setAddingTo(null);
                        }
                      }}
                      placeholder={`Add a point to ${section.title}…`}
                      aria-label={`Add a point to ${section.title}`}
                      className="input !py-1.5 flex-1 text-xs"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPoint.trim()) return;
                        mutate(section.id, (current) => ({
                          ...current,
                          items: [...current.items.filter((value) => value !== current.emptyFallback), newPoint.trim()],
                        }));
                        setNewPoint('');
                        setAddingTo(null);
                      }}
                      className="btn btn-primary btn-sm !py-1.5"
                    >
                      Add
                    </button>
                    <button type="button" onClick={() => setAddingTo(null)} className="btn btn-ghost btn-sm !py-1.5">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTo(section.id);
                      setNewPoint('');
                    }}
                    className="ml-7 mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-faint opacity-100 transition-opacity hover:text-ink sm:opacity-0 sm:group-hover/section:opacity-100 focus:opacity-100"
                  >
                    <Plus className="h-3 w-3" /> Add point
                  </button>
                )}
                  </div>
                </div>
              </section>
              );
            })}
          </div>

          <div className="border-t border-line bg-surface2/50 px-5 py-4 sm:px-8">
            <button type="button" onClick={addSection} className="btn btn-secondary btn-sm">
              <Plus className="h-3.5 w-3.5" /> Add section
            </button>
          </div>
        </article>
      ) : tab === 'checklist' ? (
        <div className="tab-panel-enter grid gap-4 lg:grid-cols-3">
          <div className="interactive-card reveal lg:col-span-2 rounded-[22px] border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setOpenDeliverables((prev) => !prev)}
                aria-expanded={openDeliverables}
                aria-label="Toggle Confirmed deliverables"
                className="text-left"
              >
                <span className="inline-flex items-center gap-2">
                  <h2 className="text-lg text-ink">Confirmed deliverables</h2>
                  <ChevronDown
                    className={`h-4 w-4 text-faint transition-transform duration-200 ${
                      openDeliverables ? 'rotate-180' : ''
                    }`}
                  />
                </span>
                <p className="mt-1 text-xs text-muted">Only what the client explicitly asked for appears here.</p>
              </button>
              <div className="text-right">
                <p className="font-mono text-lg font-semibold text-ink">{progress}%</p>
                <p className="text-[10px] text-faint">
                  {completed} of {deliverables.length} done
                </p>
              </div>
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-[var(--ok-dot)] transition-[width] duration-500" style={{ width: `${progress}%` }} />
            </div>

            <div className="accordion-grid" data-open={openDeliverables ? 'true' : 'false'}>
              <div className="accordion-inner">
            <div className="mt-5 divide-y divide-line">
              {deliverables.length === 0 && <p className="py-6 text-center text-xs text-faint">No confirmed deliverables yet.</p>}
              {deliverables.map((item, idx) => {
                const isDragging = dragIndex === idx;
                const isDropTarget = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
                return (
                <div
                  key={item.id}
                  draggable={deliverables.length > 1}
                  onDragStart={(event) => {
                    setDragIndex(idx);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', item.id);
                  }}
                  onDragOver={(event) => {
                    if (dragIndex === null) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragIndex !== null) reorderDeliverable(dragIndex, idx);
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  style={{ '--stagger-index': idx } as CSSProperties}
                  className={`stagger-item group/deliv flex flex-wrap items-center gap-2.5 py-3 transition-[transform,background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
                    isDragging
                      ? 'z-10 scale-[1.015] rounded-xl bg-surface2/95 px-2.5 shadow-lg opacity-90'
                      : isDropTarget
                        ? 'rounded-xl bg-accent-tint/50 px-2 ring-1 ring-[color:var(--accent-line)]'
                        : ''
                  }`}
                >
                  {deliverables.length > 1 && (
                    <span
                      className="hidden cursor-grab items-center text-faint hover:text-ink active:cursor-grabbing sm:inline-flex"
                      title="Drag to reorder deliverable"
                      aria-hidden="true"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleDeliverable(item.id)}
                    aria-label={`Toggle ${item.name}`}
                    aria-pressed={item.checked}
                    className="text-accent-strong"
                  >
                    {item.checked ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-[5px] border border-[color:var(--ok-dot)] bg-[color:var(--ok-bg)] text-ok">
                        <AnimatedCheck className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <Square className="h-5 w-5 text-faint" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${item.checked ? 'text-faint line-through' : 'text-ink'}`}>{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{item.description}</p>
                  </div>
                  <DropdownSelect<DeliverableItem['status']>
                    value={item.status}
                    onChange={(nextStatus) =>
                      onChangeDeliverables(
                        deliverables.map((current) =>
                          current.id === item.id
                            ? {
                                ...current,
                                status: nextStatus,
                                checked: nextStatus === 'Done',
                              }
                            : current,
                        ),
                      )
                    }
                    ariaLabel={`Status for ${item.name}`}
                    size="pill"
                    autoWidth
                    align="right"
                    menuMinWidth={165}
                    options={[
                      { value: 'Confirmed', label: 'Confirmed', dotColor: '#7f5ec0' },
                      { value: 'In Progress', label: 'In progress', dotColor: '#c98a32' },
                      { value: 'Done', label: 'Done', dotColor: '#3f8f5f' },
                    ]}
                  />
                  {deliverables.length > 1 && (
                    <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover/deliv:opacity-100 focus-within:opacity-100">
                      <button
                        type="button"
                        aria-label={`Move ${item.name} up`}
                        disabled={idx === 0}
                        onClick={() => reorderDeliverable(idx, idx - 1)}
                        className="rounded p-1 text-faint hover:text-ink disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${item.name} down`}
                        disabled={idx === deliverables.length - 1}
                        onClick={() => reorderDeliverable(idx, idx + 1)}
                        className="rounded p-1 text-faint hover:text-ink disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => setDeleteTarget({ kind: 'deliverable', id: item.id, label: item.name })}
                    className="rounded p-1 text-faint hover:text-alert"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                );
              })}
            </div>

            {showAdd ? (
              <div className="mt-4 space-y-2 rounded-xl border border-line bg-surface2 p-3">
                <input
                  value={itemName}
                  onChange={(event) => setItemName(event.target.value)}
                  placeholder="Deliverable name"
                  aria-label="Deliverable name"
                  className="input !py-1.5 text-xs"
                />
                <input
                  value={itemDescription}
                  onChange={(event) => setItemDescription(event.target.value)}
                  placeholder="Short description"
                  aria-label="Deliverable description"
                  className="input !py-1.5 text-xs"
                />
                <div className="flex items-center gap-2">
                  <DropdownSelect<'confirmed' | 'pending'>
                    value={itemTarget}
                    onChange={setItemTarget}
                    ariaLabel="Deliverable list"
                    size="sm"
                    options={[
                      { value: 'confirmed', label: 'Confirmed deliverable', dotColor: '#3f8f5f' },
                      { value: 'pending', label: 'Pending confirmation', dotColor: '#c98a32' },
                    ]}
                  />
                  <button
                    type="button"
                    disabled={!itemName.trim()}
                    onClick={() => {
                      const next: DeliverableItem = {
                        id: `manual-${Date.now()}`,
                        name: itemName.trim(),
                        description: itemDescription.trim() || 'Added manually by you.',
                        status: itemTarget === 'confirmed' ? 'Confirmed' : 'Pending Confirmation',
                        checked: false,
                        isPendingConfirmation: itemTarget === 'pending',
                        isManual: true,
                      };
                      if (itemTarget === 'confirmed') onChangeDeliverables([...deliverables, next]);
                      else onChangePending([...pendingDeliverables, next]);
                      setItemName('');
                      setItemDescription('');
                      setShowAdd(false);
                    }}
                    className="btn btn-primary btn-sm !py-1.5"
                  >
                    Add
                  </button>
                  <button type="button" onClick={() => setShowAdd(false)} className="btn btn-ghost btn-sm !py-1.5">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setShowAdd(true)} className="btn btn-secondary btn-sm mt-4">
                <Plus className="h-3.5 w-3.5" /> Add deliverable
              </button>
            )}
              </div>
            </div>
          </div>

          <aside className="interactive-card reveal reveal-2 rounded-[22px] border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] p-5">
            <button
              type="button"
              onClick={() => setOpenPending((prev) => !prev)}
              aria-expanded={openPending}
              aria-label="Toggle Pending client confirmation"
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-[color:var(--warn-ink)]">
                Pending client confirmation
                <span className="rounded-full bg-surface/60 px-2 py-0.5 text-[10px]">{pendingDeliverables.length}</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[color:var(--warn-ink)]/80 transition-transform duration-200 ${
                  openPending ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div className="accordion-grid" data-open={openPending ? 'true' : 'false'}>
              <div className="accordion-inner">
            <p className="mt-1.5 text-[11px] leading-relaxed text-[color:var(--warn-ink)]/85">
              These cannot be locked in until the client responds. They are deliberately kept out of the confirmed list.
            </p>
            <div className="mt-3 space-y-2">
              {pendingDeliverables.length === 0 && <p className="text-[11px] text-[color:var(--warn-ink)]/70">Nothing pending.</p>}
              {pendingDeliverables.map((item) => (
                <div key={item.id} className="rounded-lg border border-[color:var(--warn-line)] bg-surface/70 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[11px] font-medium text-ink">{item.name}</p>
                    <button
                      type="button"
                      aria-label={`Remove pending ${item.name}`}
                      onClick={() => setDeleteTarget({ kind: 'pending', id: item.id, label: item.name })}
                      className="rounded p-0.5 text-faint hover:text-alert"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{item.description}</p>
                </div>
              ))}
            </div>
              </div>
            </div>
          </aside>
        </div>
      ) : tab === 'passport' && analysis ? (
        <div className="tab-panel-enter">
          <ProjectPassport projectTitle={title} analysis={analysis} />
        </div>
      ) : tab === 'changes' && analysis ? (
        <div className="tab-panel-enter">
          <ChangeRequestPanel
            baseline={analysis}
            onMergeChangeRequest={(changeText) => {
              onMergeChangeRequest?.(changeText);
              setTab('brief');
            }}
          />
        </div>
      ) : null}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'section') {
            onChangeSections(sections.filter((item) => item.id !== deleteTarget.id));
            notify('Section removed from brief.');
          } else if (deleteTarget.kind === 'point') {
            mutate(deleteTarget.sectionId, (current) => {
              const remaining = current.items.filter((_, idx) => idx !== deleteTarget.itemIndex);
              return { ...current, items: remaining.length ? remaining : [current.emptyFallback] };
            });
            notify('Point removed.');
          } else if (deleteTarget.kind === 'deliverable') {
            onChangeDeliverables(deliverables.filter((current) => current.id !== deleteTarget.id));
            notify('Deliverable removed.');
          } else {
            onChangePending(pendingDeliverables.filter((current) => current.id !== deleteTarget.id));
            notify('Pending deliverable removed.');
          }
          setDeleteTarget(null);
        }}
        title={
          deleteTarget?.kind === 'section'
            ? 'Delete brief section?'
            : deleteTarget?.kind === 'point'
              ? 'Delete brief point?'
              : deleteTarget?.kind === 'deliverable'
                ? 'Remove confirmed deliverable?'
                : 'Remove pending deliverable?'
        }
        description="This updates your editable project brief right away."
        itemName={deleteTarget?.label}
        consequence={
          deleteTarget?.kind === 'section'
            ? 'All points inside this section will be removed from the brief document.'
            : 'This item will be removed from your generated document.'
        }
        confirmLabel="Remove"
        cancelLabel="Keep it"
      />
    </div>
  );
}
