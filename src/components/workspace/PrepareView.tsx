import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Copy,
  Download,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AnalysisResult, BriefSection, DeliverableItem } from '../../types';
import { ChangeRequestPanel } from './ChangeRequestPanel';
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
        <div className="inline-flex rounded-full border border-line bg-surface2 p-1">
          {(
            [
              ['brief', 'Project brief'],
              ['checklist', 'Deliverables'],
              ...(analysis
                ? ([
                    ['passport', 'Project passport'],
                    ['changes', 'Change analyzer'],
                  ] as const)
                : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              aria-label={
                id === 'brief'
                  ? 'Show project brief'
                  : id === 'checklist'
                    ? 'Show deliverables checklist'
                    : id === 'passport'
                      ? 'Show project passport'
                      : 'Show change request analyzer'
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                tab === id ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(36,35,43,0.08)]' : 'text-muted hover:text-ink'
              }`}
            >
              {label}
              {id === 'checklist' && <span className="ml-1.5 font-mono text-[10px] text-faint">{deliverables.length}</span>}
            </button>
          ))}
        </div>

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
            {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" onClick={exportBrief} className="btn btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        </div>
      </div>

      {tab === 'brief' ? (
        <article className="interactive-card reveal overflow-hidden rounded-[22px] border border-line bg-surface">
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
            </div>
          </div>

          <div className="divide-y divide-line px-5 sm:px-8">
            {sections.map((section, index) => (
              <section key={section.id} className="group/section py-6">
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
                        <h3 className="text-lg leading-tight text-ink">{section.title}</h3>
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
                      onClick={() => onChangeSections(sections.filter((item) => item.id !== section.id))}
                      className="rounded p-1 text-faint hover:text-alert"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <ul className="mt-3 space-y-1.5 pl-7">
                  {section.items.map((item, itemIndex) => {
                    const rowKey = `${section.id}-${itemIndex}`;
                    const isTbd = item === section.emptyFallback || /^to be confirmed$/i.test(item);
                    const isUserAdded = !isTbd && !originalItems.has(item);
                    return (
                      <li key={rowKey} className="group/row flex items-start justify-between gap-2 rounded-lg px-2 py-1 hover:bg-surface2/70">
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
                                  mutate(section.id, (current) => {
                                    const remaining = current.items.filter((_, idx) => idx !== itemIndex);
                                    return { ...current, items: remaining.length ? remaining : [current.emptyFallback] };
                                  })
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
              </section>
            ))}
          </div>

          <div className="border-t border-line bg-surface2/50 px-5 py-4 sm:px-8">
            <button type="button" onClick={addSection} className="btn btn-secondary btn-sm">
              <Plus className="h-3.5 w-3.5" /> Add section
            </button>
          </div>
        </article>
      ) : tab === 'checklist' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="interactive-card reveal lg:col-span-2 rounded-[22px] border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg text-ink">Confirmed deliverables</h2>
                <p className="mt-1 text-xs text-muted">Only what the client explicitly asked for appears here.</p>
              </div>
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

            <div className="mt-5 divide-y divide-line">
              {deliverables.length === 0 && <p className="py-6 text-center text-xs text-faint">No confirmed deliverables yet.</p>}
              {deliverables.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleDeliverable(item.id)}
                    aria-label={`Toggle ${item.name}`}
                    aria-pressed={item.checked}
                    className="text-accent-strong"
                  >
                    {item.checked ? (
                      <CheckSquare className="check-pop h-5 w-5 text-ok" />
                    ) : (
                      <Square className="h-5 w-5 text-faint" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${item.checked ? 'text-faint line-through' : 'text-ink'}`}>{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{item.description}</p>
                  </div>
                  <select
                    value={item.status}
                    onChange={(event) =>
                      onChangeDeliverables(
                        deliverables.map((current) =>
                          current.id === item.id
                            ? {
                                ...current,
                                status: event.target.value as DeliverableItem['status'],
                                checked: event.target.value === 'Done',
                              }
                            : current,
                        ),
                      )
                    }
                    aria-label={`Status for ${item.name}`}
                    className="rounded-full border border-line bg-surface2 px-2.5 py-1 text-[11px] text-muted"
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="In Progress">In progress</option>
                    <option value="Done">Done</option>
                  </select>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => onChangeDeliverables(deliverables.filter((current) => current.id !== item.id))}
                    className="rounded p-1 text-faint hover:text-alert"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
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
                  <select
                    value={itemTarget}
                    onChange={(event) => setItemTarget(event.target.value as 'confirmed' | 'pending')}
                    aria-label="Deliverable list"
                    className="select !py-1.5 text-xs"
                  >
                    <option value="confirmed">Confirmed deliverable</option>
                    <option value="pending">Pending confirmation</option>
                  </select>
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

          <aside className="interactive-card reveal reveal-2 rounded-[22px] border border-[color:var(--warn-line)] bg-[color:var(--warn-bg)] p-5">
            <h3 className="flex items-center gap-2 text-sm font-medium text-[color:var(--warn-ink)]">
              Pending client confirmation
              <span className="rounded-full bg-surface/60 px-2 py-0.5 text-[10px]">{pendingDeliverables.length}</span>
            </h3>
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
                      onClick={() => onChangePending(pendingDeliverables.filter((current) => current.id !== item.id))}
                      className="rounded p-0.5 text-faint hover:text-alert"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">{item.description}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : tab === 'passport' && analysis ? (
        <ProjectPassport projectTitle={title} analysis={analysis} />
      ) : tab === 'changes' && analysis ? (
        <ChangeRequestPanel
          baseline={analysis}
          onMergeChangeRequest={(changeText) => {
            onMergeChangeRequest?.(changeText);
            setTab('brief');
          }}
        />
      ) : null}
    </div>
  );
}
