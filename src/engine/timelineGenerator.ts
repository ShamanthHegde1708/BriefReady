import type { BriefSection, ConfirmedRequirement, DeliverableItem } from '../types';

export interface TimelineTaskInput {
  id: string;
  title: string;
  owner: 'Developer' | 'Client';
  dueDate: string;
  completed: boolean;
  estimatedHours: number;
  reminderMinutes: number;
}

export interface TimelinePhaseInput {
  id: string;
  number: string;
  title: string;
  milestoneTitle: string;
  targetDate: string;
  summary: string;
  tasks: TimelineTaskInput[];
}

export interface GeneratedTimeline {
  projectTitle: string;
  startDate: string;
  targetLaunchDate: string;
  phases: TimelinePhaseInput[];
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeIsoDate(candidate: unknown, fallback?: string): string {
  const safeFallback =
    fallback && /^\d{4}-\d{2}-\d{2}$/.test(fallback) && !Number.isNaN(new Date(`${fallback}T00:00:00Z`).getTime())
      ? fallback
      : toIsoDate(new Date());
  if (typeof candidate !== 'string') return safeFallback;
  const trimmed = candidate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return safeFallback;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || toIsoDate(parsed) !== trimmed) return safeFallback;
  return trimmed;
}

function addDays(baseIso: string, days: number): string {
  const safeBase = sanitizeIsoDate(baseIso);
  const parsed = new Date(`${safeBase}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return Number.isNaN(parsed.getTime()) ? safeBase : toIsoDate(parsed);
}

function daysBetween(startIso: string, endIso: string): number {
  const a = new Date(`${startIso}T00:00:00Z`).getTime();
  const b = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 28;
  return Math.max(7, Math.round((b - a) / 86400_000));
}

export function inferTargetDeadline(confirmed: ConfirmedRequirement[], rawText: string, startIso: string): string {
  const source = [
    ...confirmed.filter((c) => c.category === 'Deadline').map((c) => `${c.title} ${c.quote}`),
    rawText,
  ].join(' ');

  const isoMatch = source.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const dt = new Date(`${isoMatch[1]}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && isoMatch[1] > startIso) return isoMatch[1];
  }

  const relMatch = source.match(/\b(?:within|in)\s+(\d+)\s+(days?|weeks?|months?)\b/i);
  if (relMatch) {
    const n = Number(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    const days = unit.startsWith('day') ? n : unit.startsWith('week') ? n * 7 : n * 30;
    if (days > 0 && days <= 365) return addDays(startIso, days);
  }

  const monthDay = source.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i,
  );
  if (monthDay) {
    const month = MONTHS[monthDay[1].toLowerCase()];
    const day = Number(monthDay[2]);
    if (typeof month === 'number' && day >= 1 && day <= 31) {
      const base = new Date(`${startIso}T00:00:00Z`);
      let year = monthDay[3] ? Number(monthDay[3]) : base.getUTCFullYear();
      let candidate = new Date(Date.UTC(year, month, day));
      if (!monthDay[3] && candidate.getTime() <= base.getTime()) {
        year += 1;
        candidate = new Date(Date.UTC(year, month, day));
      }
      return toIsoDate(candidate);
    }
  }

  return addDays(startIso, 28);
}

export function generateTimelineFromBrief(input: {
  projectTitle: string;
  originalRequest?: string;
  confirmed?: ConfirmedRequirement[];
  briefSections?: BriefSection[];
  deliverables?: DeliverableItem[];
  startDate?: string;
  targetLaunchDate?: string;
}): GeneratedTimeline {
  const startIso =
    input.startDate && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
      ? input.startDate
      : toIsoDate(new Date());
  const confirmed = Array.isArray(input.confirmed) ? input.confirmed : [];
  const deliverables = Array.isArray(input.deliverables) ? input.deliverables : [];

  const targetIso =
    input.targetLaunchDate && /^\d{4}-\d{2}-\d{2}$/.test(input.targetLaunchDate) && input.targetLaunchDate > startIso
      ? input.targetLaunchDate
      : inferTargetDeadline(confirmed, input.originalRequest ?? '', startIso);

  const totalDays = daysBetween(startIso, targetIso);
  const p1End = addDays(startIso, Math.max(2, Math.round(totalDays * 0.18)));
  const p2End = addDays(startIso, Math.max(4, Math.round(totalDays * 0.5)));
  const p3End = addDays(startIso, Math.max(6, Math.round(totalDays * 0.82)));
  const p4End = targetIso;

  const clientAssetTasks: TimelineTaskInput[] = [
    {
      id: 'tsk-1-1',
      title: 'Approve baseline project brief & scope',
      owner: 'Client',
      dueDate: addDays(startIso, 1),
      completed: false,
      estimatedHours: 1,
      reminderMinutes: 1440,
    },
    ...confirmed
      .filter((c) => c.category === 'Content' || c.category === 'Responsibilities')
      .slice(0, 2)
      .map((c, idx) => ({
        id: `tsk-1-c-${idx + 1}`,
        title: c.title,
        owner: 'Client' as const,
        dueDate: p1End,
        completed: false,
        estimatedHours: 2,
        reminderMinutes: 1440,
      })),
  ];
  if (clientAssetTasks.length === 1) {
    clientAssetTasks.push({
      id: 'tsk-1-2',
      title: 'Share brand assets, copy, and access credentials',
      owner: 'Client',
      dueDate: p1End,
      completed: false,
      estimatedHours: 2,
      reminderMinutes: 1440,
    });
  }

  const featureDeliverables = deliverables.length > 0
    ? deliverables.map((d) => ({
        title: d.name,
        completed: Boolean(d.checked),
      }))
    : confirmed
        .filter((c) => c.category === 'Pages' || c.category === 'Features')
        .map((c) => ({ title: c.title.replace(/\s*\(.*\)$/, ''), completed: false }));

  const mid = Math.max(1, Math.ceil(featureDeliverables.length / 2));
  const coreBatch = featureDeliverables.slice(0, mid);
  const integrationBatch = featureDeliverables.slice(mid);

  const phase2Tasks: TimelineTaskInput[] =
    coreBatch.length > 0
      ? coreBatch.map((item, idx) => ({
          id: `tsk-2-${idx + 1}`,
          title: `Build ${item.title}`,
          owner: 'Developer',
          dueDate: addDays(p1End, Math.max(1, Math.round(((daysBetween(p1End, p2End)) * (idx + 1)) / coreBatch.length))),
          completed: item.completed,
          estimatedHours: 6,
          reminderMinutes: 1440,
        }))
      : [
          {
            id: 'tsk-2-1',
            title: 'Set up core architecture & primary layouts',
            owner: 'Developer',
            dueDate: p2End,
            completed: false,
            estimatedHours: 8,
            reminderMinutes: 1440,
          },
        ];

  const phase3Tasks: TimelineTaskInput[] =
    integrationBatch.length > 0
      ? integrationBatch.map((item, idx) => ({
          id: `tsk-3-${idx + 1}`,
          title: `Implement & wire ${item.title}`,
          owner: 'Developer',
          dueDate: addDays(p2End, Math.max(1, Math.round(((daysBetween(p2End, p3End)) * (idx + 1)) / integrationBatch.length))),
          completed: item.completed,
          estimatedHours: 6,
          reminderMinutes: 1440,
        }))
      : [
          {
            id: 'tsk-3-1',
            title: 'Complete integrations, responsive polish & staging preview',
            owner: 'Developer',
            dueDate: p3End,
            completed: false,
            estimatedHours: 8,
            reminderMinutes: 1440,
          },
        ];

  const phase4Tasks: TimelineTaskInput[] = [
    {
      id: 'tsk-4-1',
      title: 'Client staging review & final feedback round',
      owner: 'Client',
      dueDate: addDays(p3End, Math.max(1, Math.floor(daysBetween(p3End, p4End) * 0.5))),
      completed: false,
      estimatedHours: 2,
      reminderMinutes: 1440,
    },
    {
      id: 'tsk-4-2',
      title: 'Final QA, deployment & kickoff handoff',
      owner: 'Developer',
      dueDate: p4End,
      completed: false,
      estimatedHours: 4,
      reminderMinutes: 1440,
    },
  ];

  const phases: TimelinePhaseInput[] = [
    {
      id: 'ph-1',
      number: '01',
      title: 'Kickoff & Client Handoff',
      milestoneTitle: 'Brief approved & assets received',
      targetDate: p1End,
      summary: 'Lock confirmed scope, receive brand assets/copy, and prepare staging.',
      tasks: clientAssetTasks,
    },
    {
      id: 'ph-2',
      number: '02',
      title: 'Foundation & Core Deliverables',
      milestoneTitle: 'Core structure ready for review',
      targetDate: p2End,
      summary: 'Deliver primary pages, structure, and foundational components.',
      tasks: phase2Tasks,
    },
    {
      id: 'ph-3',
      number: '03',
      title: 'Features & Integrations',
      milestoneTitle: 'Feature-complete staging milestone',
      targetDate: p3End,
      summary: 'Wire confirmed features, third-party integrations, and edge cases.',
      tasks: phase3Tasks,
    },
    {
      id: 'ph-4',
      number: '04',
      title: 'Review, QA & Launch',
      milestoneTitle: `${input.projectTitle || 'Project'} launch`,
      targetDate: p4End,
      summary: 'Final client walkthrough, acceptance sign-off, and production release.',
      tasks: phase4Tasks,
    },
  ];

  return {
    projectTitle: input.projectTitle || 'Untitled project',
    startDate: startIso,
    targetLaunchDate: p4End,
    phases,
  };
}

function compactDate(isoDate: string): string {
  return sanitizeIsoDate(isoDate).replace(/-/g, '');
}

export function buildGoogleCalendarUrl(input: {
  title: string;
  date: string;
  details: string;
}): string {
  const start = compactDate(input.date);
  const end = compactDate(addDays(input.date, 1));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: input.title,
    dates: `${start}/${end}`,
    details: input.details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildTimelineIcs(timeline: {
  id?: string;
  projectTitle: string;
  phases: TimelinePhaseInput[];
}): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BriefReady//Project Timeline//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`${timeline.projectTitle} — BriefReady`)}`,
  ];

  for (const phase of Array.isArray(timeline.phases) ? timeline.phases : []) {
    const safePhaseDate = sanitizeIsoDate(phase?.targetDate);
    const mStart = compactDate(safePhaseDate);
    const mEnd = compactDate(addDays(safePhaseDate, 1));
    lines.push(
      'BEGIN:VEVENT',
      `UID:briefready-ms-${timeline.id ?? 'local'}-${String(phase?.id || 'ph').replace(/[^a-zA-Z0-9_-]/g, '')}@briefready.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${mStart}`,
      `DTEND;VALUE=DATE:${mEnd}`,
      `SUMMARY:${escapeIcsText(`[Milestone] ${timeline.projectTitle}: ${phase?.milestoneTitle ?? 'Milestone'}`)}`,
      `DESCRIPTION:${escapeIcsText(`${phase?.title ?? 'Phase'} — ${phase?.summary ?? ''}`)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:BriefReady milestone reminder (1 day ahead)',
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    );

    for (const task of Array.isArray(phase?.tasks) ? phase.tasks : []) {
      const safeTaskDate = sanitizeIsoDate(task?.dueDate, safePhaseDate);
      const tStart = compactDate(safeTaskDate);
      const tEnd = compactDate(addDays(safeTaskDate, 1));
      const safeReminderMin =
        typeof task?.reminderMinutes === 'number' && Number.isFinite(task.reminderMinutes)
          ? Math.max(15, Math.min(43200, Math.round(task.reminderMinutes)))
          : 1440;
      lines.push(
        'BEGIN:VEVENT',
        `UID:briefready-tsk-${timeline.id ?? 'local'}-${String(phase?.id || 'ph').replace(/[^a-zA-Z0-9_-]/g, '')}-${String(task?.id || 'tsk').replace(/[^a-zA-Z0-9_-]/g, '')}@briefready.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${tStart}`,
        `DTEND;VALUE=DATE:${tEnd}`,
        `SUMMARY:${escapeIcsText(`[${task?.owner === 'Client' ? 'Client' : 'Developer'}] ${task?.title ?? 'Task'}`)}`,
        `DESCRIPTION:${escapeIcsText(`Project: ${timeline.projectTitle} | Phase ${phase?.number ?? '01'}: ${phase?.title ?? 'Phase'} (${Number.isFinite(task?.estimatedHours) ? task.estimatedHours : 2}h)`)}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:BriefReady task deadline reminder',
        `TRIGGER:-PT${safeReminderMin}M`,
        'END:VALARM',
        'END:VEVENT',
      );
    }
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
