import {
  Calendar,
  CalendarPlus,
  Check,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { KineticHeading } from '../components/MotionPrimitives';
import { AnimatedCheck, ConfirmDeleteModal, DropdownSelect, EmptyState, PageHeading, RollingNumber, Spinner } from '../components/ui';
import {
  buildGoogleCalendarUrl,
  buildTimelineIcs,
  generateTimelineFromBrief,
} from '../engine/timelineGenerator';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import {
  loadDemoBrief,
  type BriefRecord,
  type CalendarStatusView,
  type ProjectTimelineRecord,
  type TimelinePhaseRecord,
  type TimelineTaskRecord,
} from '../lib/records';
import { useToast } from '../lib/toast';
import { copyTextToClipboard } from '../utils/clipboard';
import { triggerDownload } from '../utils/cardExport';

const DEMO_TIMELINES_KEY = 'briefready:demo-timelines';

function loadDemoTimelines(): ProjectTimelineRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_TIMELINES_KEY);
    return raw ? (JSON.parse(raw) as ProjectTimelineRecord[]) : [];
  } catch {
    return [];
  }
}

function saveDemoTimelines(items: ProjectTimelineRecord[]): void {
  try {
    localStorage.setItem(DEMO_TIMELINES_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

export function Timeline() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [briefs, setBriefs] = useState<BriefRecord[]>([]);
  const [timelines, setTimelines] = useState<ProjectTimelineRecord[]>([]);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatusView | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState('');
  const [activeTimelineId, setActiveTimelineId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetLaunchDate, setTargetLaunchDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [addingPhaseId, setAddingPhaseId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskOwner, setNewTaskOwner] = useState<'Developer' | 'Client'>('Developer');
  const [copiedFeed, setCopiedFeed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      const demo = loadDemoBrief();
      const bList = demo ? [demo] : [];
      const tList = loadDemoTimelines();
      setBriefs(bList);
      setTimelines(tList);
      setSelectedBriefId(bList[0]?.id ?? '');
      setActiveTimelineId(tList[0]?.id ?? '');
      setLoading(false);
      return;
    }

    Promise.all([
      api<{ briefs: BriefRecord[] }>('/briefs'),
      api<{ timelines: ProjectTimelineRecord[] }>('/timelines'),
      api<CalendarStatusView>('/calendar/status').catch(() => null),
    ])
      .then(([bData, tData, calData]) => {
        if (cancelled) return;
        setBriefs(bData.briefs);
        setTimelines(tData.timelines);
        setCalendarStatus(calData);
        setSelectedBriefId((prev) => prev || bData.briefs[0]?.id || '');
        setActiveTimelineId((prev) => prev || tData.timelines[0]?.id || '');
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [user]);

  const activeTimeline = useMemo(
    () => timelines.find((t) => t.id === activeTimelineId) ?? timelines[0] ?? null,
    [timelines, activeTimelineId],
  );

  const progressStats = useMemo(() => {
    if (!activeTimeline) return { total: 0, done: 0, pct: 0 };
    const tasks = activeTimeline.phases.flatMap((p) => p.tasks);
    const done = tasks.filter((t) => t.completed).length;
    const total = tasks.length;
    return { total, done, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
  }, [activeTimeline]);

  const handleGenerate = async () => {
    const brief = briefs.find((b) => b.id === selectedBriefId);
    if (!brief) return;
    setGenerating(true);
    try {
      if (!user) {
        const gen = generateTimelineFromBrief({
          projectTitle: brief.title,
          originalRequest: brief.originalRequest,
          confirmed: brief.analysis?.confirmed ?? [],
          briefSections: brief.briefSections,
          deliverables: brief.deliverables,
          startDate,
          targetLaunchDate: targetLaunchDate || undefined,
        });
        const nowIso = new Date().toISOString();
        const existing = timelines.find((t) => t.briefId === brief.id);
        const rec: ProjectTimelineRecord = {
          id: existing?.id ?? `tml-demo-${Date.now()}`,
          briefId: brief.id,
          projectTitle: gen.projectTitle,
          startDate: gen.startDate,
          targetLaunchDate: gen.targetLaunchDate,
          phases: gen.phases,
          googleSyncedAt: existing?.googleSyncedAt ?? null,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        const next = existing ? timelines.map((t) => (t.id === rec.id ? rec : t)) : [rec, ...timelines];
        saveDemoTimelines(next);
        setTimelines(next);
        setActiveTimelineId(rec.id);
        notify('Project timeline generated from brief.', 'success');
        return;
      }

      const res = await api<{ timeline: ProjectTimelineRecord }>('/timelines/generate', {
        method: 'POST',
        body: JSON.stringify({
          briefId: brief.id,
          projectTitle: brief.title,
          startDate,
          targetLaunchDate: targetLaunchDate || undefined,
        }),
      });
      setTimelines((prev) => [res.timeline, ...prev.filter((t) => t.id !== res.timeline.id)]);
      setActiveTimelineId(res.timeline.id);
      notify('Project phases, milestones, and deadlines generated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not generate timeline.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const persistPhases = async (timeline: ProjectTimelineRecord, nextPhases: TimelinePhaseRecord[], markGoogleSynced = false) => {
    const previousTimeline = timeline;
    const updatedLocal: ProjectTimelineRecord = {
      ...timeline,
      phases: nextPhases,
      googleSyncedAt: markGoogleSynced ? new Date().toISOString() : timeline.googleSyncedAt,
      updatedAt: new Date().toISOString(),
    };
    setTimelines((prev) => prev.map((t) => (t.id === timeline.id ? updatedLocal : t)));

    if (!user) {
      saveDemoTimelines(timelines.map((t) => (t.id === timeline.id ? updatedLocal : t)));
      return;
    }

    try {
      const res = await api<{ timeline: ProjectTimelineRecord }>(`/timelines/${timeline.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ phases: nextPhases, markGoogleSynced }),
      });
      setTimelines((prev) => prev.map((t) => (t.id === res.timeline.id ? res.timeline : t)));
    } catch (err) {
      setTimelines((prev) => prev.map((t) => (t.id === previousTimeline.id ? previousTimeline : t)));
      notify(err instanceof Error ? err.message : 'Could not save timeline update. Restored previous state.', 'error');
    }
  };

  const toggleTask = (phaseId: string, taskId: string) => {
    if (!activeTimeline) return;
    const nextPhases = activeTimeline.phases.map((p) =>
      p.id === phaseId
        ? { ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)) }
        : p,
    );
    void persistPhases(activeTimeline, nextPhases);
  };

  const updateTaskDate = (phaseId: string, taskId: string, dueDate: string) => {
    if (!activeTimeline || !dueDate) return;
    const nextPhases = activeTimeline.phases.map((p) =>
      p.id === phaseId
        ? { ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, dueDate } : t)) }
        : p,
    );
    void persistPhases(activeTimeline, nextPhases);
  };

  const addTask = (phaseId: string) => {
    if (!activeTimeline || !newTaskTitle.trim()) return;
    const phase = activeTimeline.phases.find((p) => p.id === phaseId);
    const task: TimelineTaskRecord = {
      id: `tsk-${Date.now()}`,
      title: newTaskTitle.trim(),
      owner: newTaskOwner,
      dueDate: phase?.targetDate ?? activeTimeline.targetLaunchDate,
      completed: false,
      estimatedHours: 4,
      reminderMinutes: 1440,
    };
    const nextPhases = activeTimeline.phases.map((p) =>
      p.id === phaseId ? { ...p, tasks: [...p.tasks, task] } : p,
    );
    void persistPhases(activeTimeline, nextPhases);
    setNewTaskTitle('');
    setAddingPhaseId(null);
  };

  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'timeline'; id: string; title: string }
    | { kind: 'task'; phaseId: string; taskId: string; title: string }
    | null
  >(null);

  const removeTask = (phaseId: string, taskId: string, title?: string) => {
    setDeleteTarget({ kind: 'task', phaseId, taskId, title: title ?? 'Task' });
  };

  const confirmDeleteTarget = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'task') {
      if (!activeTimeline) return;
      const nextPhases = activeTimeline.phases.map((p) =>
        p.id === deleteTarget.phaseId ? { ...p, tasks: p.tasks.filter((t) => t.id !== deleteTarget.taskId) } : p,
      );
      setDeleteTarget(null);
      notify('Task removed.');
      void persistPhases(activeTimeline, nextPhases);
      return;
    }
    await executeDeleteTimeline();
    setDeleteTarget(null);
  };

  const downloadIcs = () => {
    if (!activeTimeline) return;
    const ics = buildTimelineIcs(activeTimeline);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const slug = activeTimeline.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project';
    triggerDownload(blob, `${slug}-schedule.ics`);
    void persistPhases(activeTimeline, activeTimeline.phases, true);
    notify('Downloaded .ics schedule with milestone & deadline reminders.', 'success');
  };

  const copyFeedUrl = async () => {
    if (!calendarStatus?.feedUrl) return;
    if (await copyTextToClipboard(calendarStatus.feedUrl)) {
      setCopiedFeed(true);
      notify('Google Calendar subscription URL copied.', 'success');
      setTimeout(() => setCopiedFeed(false), 1800);
    }
  };

  const deleteTimeline = () => {
    if (!activeTimeline) return;
    setDeleteTarget({ kind: 'timeline', id: activeTimeline.id, title: activeTimeline.projectTitle });
  };

  const executeDeleteTimeline = async () => {
    if (!activeTimeline) return;
    if (!user) {
      const next = timelines.filter((t) => t.id !== activeTimeline.id);
      saveDemoTimelines(next);
      setTimelines(next);
      setActiveTimelineId(next[0]?.id ?? '');
      notify('Timeline removed.');
      return;
    }
    try {
      await api(`/timelines/${activeTimeline.id}`, { method: 'DELETE' });
      const next = timelines.filter((t) => t.id !== activeTimeline.id);
      setTimelines(next);
      setActiveTimelineId(next[0]?.id ?? '');
      notify('Timeline removed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete timeline.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Timeline & Google Calendar"
        title="Turn approved briefs into scheduled milestones."
        description="Convert confirmed deliverables and deadlines into phased milestones and tasks, add events to Google Calendar, or subscribe with an auto-updating calendar feed."
      />

      {loading ? (
        <div className="space-y-4">
          <div className="rounded-[22px] border border-[color:var(--alpha-border)] bg-surface p-5">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="skeleton h-10 rounded-lg md:col-span-5" />
              <div className="skeleton h-10 rounded-lg md:col-span-2" />
              <div className="skeleton h-10 rounded-lg md:col-span-2" />
              <div className="skeleton h-10 rounded-full md:col-span-3" />
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-8">
              <div className="skeleton h-28 rounded-[22px]" />
              <div className="skeleton h-48 rounded-[22px]" />
            </div>
            <div className="skeleton h-64 rounded-[22px] lg:col-span-4" />
          </div>
        </div>
      ) : briefs.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title="No project briefs available yet"
          description="Create and analyze a brief first so BriefReady can turn confirmed scope and target dates into phases, milestones, and calendar tasks."
          action={
            <Link to="/workspace" className="btn btn-primary btn-sm">
              Create New Brief
            </Link>
          }
        />
      ) : (
        <>
          <section className="interactive-card reveal rounded-[22px] border border-line bg-surface p-5">
            <div className="grid gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-5">
                <label htmlFor="tl-brief" className="label">
                  Approved or active project brief
                </label>
                <DropdownSelect
                  id="tl-brief"
                  value={selectedBriefId}
                  onChange={setSelectedBriefId}
                  size="sm"
                  options={briefs.map((b) => ({
                    value: b.id,
                    label: b.title,
                    badge: `${b.deliverables.length} deliverables`,
                  }))}
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="tl-start" className="label">
                  Kickoff date
                </label>
                <input
                  id="tl-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="tl-launch" className="label">
                  Target launch (optional)
                </label>
                <input
                  id="tl-launch"
                  type="date"
                  value={targetLaunchDate}
                  onChange={(e) => setTargetLaunchDate(e.target.value)}
                  className="input text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generating || !selectedBriefId}
                  className="btn btn-primary w-full"
                >
                  {generating ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
                  {timelines.some((t) => t.briefId === selectedBriefId) ? 'Regenerate timeline' : 'Generate timeline'}
                </button>
              </div>
            </div>
          </section>

          {timelines.length > 0 && activeTimeline && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <div className="interactive-card rounded-[22px] border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {timelines.length > 1 ? (
                          <DropdownSelect
                            value={activeTimeline.id}
                            onChange={setActiveTimelineId}
                            ariaLabel="Select project timeline"
                            size="sm"
                            autoWidth
                            options={timelines.map((tl) => ({
                              value: tl.id,
                              label: tl.projectTitle,
                              description: `Target ${formatDate(tl.targetLaunchDate)}`,
                            }))}
                          />
                        ) : (
                          <h2 className="text-lg font-medium text-ink">
                            <KineticHeading
                              as="span"
                              text={activeTimeline.projectTitle}
                              triggerOnView={false}
                              visitKey={`/timelines::${activeTimeline.id}::${activeTimeline.projectTitle}`}
                            />
                          </h2>
                        )}
                        <span className="chip chip-ok !py-0.5 !text-[10px]">
                          <RollingNumber value={progressStats.done} />/{progressStats.total} tasks complete (<RollingNumber value={progressStats.pct} suffix="%" />)
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Kickoff {activeTimeline.startDate} → Target Launch {activeTimeline.targetLaunchDate}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={deleteTimeline}
                      aria-label="Delete timeline"
                      className="btn btn-ghost btn-sm text-alert"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>

                  <div
                    role="progressbar"
                    aria-label="Schedule completion"
                    aria-valuenow={progressStats.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface2"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-500"
                      style={{ width: `${progressStats.pct}%` }}
                    />
                  </div>
                </div>

                {activeTimeline.phases.map((phase) => {
                  const phaseDone = phase.tasks.filter((t) => t.completed).length;
                  const gcalMilestoneHref = buildGoogleCalendarUrl({
                    title: `[BriefReady Milestone] ${activeTimeline.projectTitle}: ${phase.milestoneTitle}`,
                    date: phase.targetDate,
                    details: `${phase.title}\n${phase.summary}\nTasks:\n${phase.tasks.map((t) => `- [${t.owner}] ${t.title} (${t.dueDate})`).join('\n')}`,
                  });

                  return (
                    <section key={phase.id} className="interactive-card rounded-[22px] border border-line bg-surface p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-accent-strong">
                              Phase {phase.number}
                            </span>
                            <h3 className="text-base font-medium text-ink">{phase.title}</h3>
                            <span className="chip !py-0.5 !text-[10px]">
                              Milestone: {phase.milestoneTitle}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {phase.summary} · Target date: <span className="font-mono text-ink">{phase.targetDate}</span> ({phaseDone}/{phase.tasks.length} done)
                          </p>
                        </div>

                        <a
                          href={gcalMilestoneHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => void persistPhases(activeTimeline, activeTimeline.phases, true)}
                          className="btn btn-secondary btn-sm shrink-0"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" /> Add milestone to Google Calendar
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </a>
                      </div>

                      <ul className="mt-3 space-y-2">
                        {phase.tasks.map((task) => {
                          const gcalTaskHref = buildGoogleCalendarUrl({
                            title: `[${task.owner}] ${task.title} — ${activeTimeline.projectTitle}`,
                            date: task.dueDate,
                            details: `BriefReady Phase ${phase.number}: ${phase.title}\nEstimated effort: ${task.estimatedHours}h`,
                          });
                          return (
                            <li
                              key={task.id}
                              className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-surface2/50 px-3 py-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => toggleTask(phase.id, task.id)}
                                aria-label={`Toggle ${task.title}`}
                                className="text-accent-strong"
                              >
                                {task.completed ? (
                                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--ok-bg)] text-ok">
                                    <AnimatedCheck className="h-3 w-3" />
                                  </span>
                                ) : (
                                  <Circle className="h-4 w-4 text-faint hover:text-ink" />
                                )}
                              </button>
                              <div className="min-w-0 flex-1">
                                <p className={`text-xs font-medium ${task.completed ? 'line-through text-faint' : 'text-ink'}`}>
                                  {task.title}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-faint">
                                  <span className={task.owner === 'Client' ? 'text-[color:var(--warn-ink)] font-medium' : ''}>
                                    Owner: {task.owner}
                                  </span>
                                  <span>· {task.estimatedHours}h</span>
                                  <span>· Reminder {task.reminderMinutes >= 1440 ? '1d before' : `${task.reminderMinutes}m before`}</span>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="date"
                                  value={task.dueDate}
                                  onChange={(e) => updateTaskDate(phase.id, task.id, e.target.value)}
                                  aria-label={`Due date for ${task.title}`}
                                  className="input !w-auto !py-1 text-[11px]"
                                />
                                <a
                                  href={gcalTaskHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Schedule in Google Calendar"
                                  className="icon-btn h-7 w-7"
                                  aria-label={`Add ${task.title} to Google Calendar`}
                                >
                                  <CalendarPlus className="h-3.5 w-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => removeTask(phase.id, task.id, task.title)}
                                  aria-label={`Remove ${task.title}`}
                                  className="icon-btn h-7 w-7 hover:!text-alert"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      {addingPhaseId === phase.id ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <input
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="New task title…"
                            className="input !py-1.5 flex-1 text-xs"
                          />
                          <DropdownSelect<'Developer' | 'Client'>
                            value={newTaskOwner}
                            onChange={setNewTaskOwner}
                            ariaLabel="Task owner"
                            size="sm"
                            autoWidth
                            menuMinWidth={160}
                            options={[
                              { value: 'Developer', label: 'Developer', dotColor: '#7f5ec0' },
                              { value: 'Client', label: 'Client', dotColor: '#3f8f5f' },
                            ]}
                          />
                          <button type="button" onClick={() => addTask(phase.id)} className="btn btn-primary btn-sm">
                            Add task
                          </button>
                          <button type="button" onClick={() => setAddingPhaseId(null)} className="btn btn-ghost btn-sm">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingPhaseId(phase.id);
                            setNewTaskTitle('');
                          }}
                          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent-strong hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add task to phase
                        </button>
                      )}
                    </section>
                  );
                })}
              </div>

              <aside className="space-y-4 lg:col-span-4">
                <section className="interactive-card rounded-[22px] border border-[color:var(--accent-line)] bg-[color:var(--accent-tint)] p-5">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-accent-strong" />
                    <h2 className="text-base font-medium text-ink">Google Calendar Sync</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    Keep all project phases, milestones, and 1-day-ahead deadline reminders synchronized with Google Calendar.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    <button type="button" onClick={downloadIcs} className="btn btn-primary btn-sm w-full">
                      <Download className="h-3.5 w-3.5" /> Export full schedule (.ics)
                    </button>

                    {calendarStatus?.feedUrl && (
                      <div className="rounded-xl border border-line bg-surface p-3">
                        <p className="text-[11px] font-medium text-ink">Live subscription URL (auto-sync)</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                          In Google Calendar → <strong>Other calendars (+) → From URL</strong>, paste this private feed so edits sync automatically:
                        </p>
                        <div className="mt-2 flex items-center gap-1.5">
                          <input
                            readOnly
                            value={calendarStatus.feedUrl}
                            aria-label="Calendar subscription feed URL"
                            className="input !py-1 font-mono text-[10px]"
                          />
                          <button type="button" onClick={copyFeedUrl} className="btn btn-secondary btn-sm shrink-0">
                            {copiedFeed ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {activeTimeline.googleSyncedAt && (
                      <p className="text-[11px] text-[color:var(--ok-ink)]">
                        Last calendar export/sync: {formatDate(activeTimeline.googleSyncedAt)}
                      </p>
                    )}

                    <p className="text-[10px] leading-relaxed text-faint">
                      {calendarStatus?.googleOAuthConfigured
                        ? 'Google OAuth credentials active on server.'
                        : 'Uses Google Calendar event templates, .ics alarms, and your private tokenized live calendar feed (zero extra login prompts needed).'}
                    </p>
                  </div>
                </section>
              </aside>
            </div>
          )}
        </>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          void confirmDeleteTarget();
        }}
        title={deleteTarget?.kind === 'task' ? 'Remove timeline task?' : 'Delete project schedule?'}
        description={
          deleteTarget?.kind === 'task'
            ? 'This removes the task from this phase and updates your live schedule.'
            : 'This permanently deletes the entire project schedule and all phases.'
        }
        itemName={deleteTarget?.title}
        consequence={
          deleteTarget?.kind === 'task'
            ? 'Any calendar sync links for this task will no longer appear in your schedule.'
            : 'All milestones, tasks, and calendar progress on this schedule will be lost. This cannot be undone.'
        }
        confirmLabel={deleteTarget?.kind === 'task' ? 'Remove task' : 'Delete schedule'}
        cancelLabel="Keep it"
      />
    </div>
  );
}
