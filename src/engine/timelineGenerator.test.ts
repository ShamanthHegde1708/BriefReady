import { describe, expect, it } from 'vitest';
import { buildGoogleCalendarUrl, buildTimelineIcs, generateTimelineFromBrief } from './timelineGenerator';

describe('timelineGenerator', () => {
  it('converts a brief into 4 phases, milestones, tasks, and valid ICS/Google Calendar links', () => {
    const timeline = generateTimelineFromBrief({
      projectTitle: 'Clothing Store',
      originalRequest: 'Launch by 2027-04-20 using Stripe and Vercel',
      confirmed: [
        {
          id: 'c1',
          title: 'Product catalog pages',
          category: 'Pages',
          quote: 'product pages',
          startIndex: 0,
          endIndex: 10,
        },
      ],
      deliverables: [
        {
          id: 'd1',
          name: 'Product catalog & cart',
          description: 'Core shopping flow',
          status: 'Confirmed',
          checked: false,
        },
        {
          id: 'd2',
          name: 'Stripe checkout',
          description: 'Payment integration',
          status: 'Confirmed',
          checked: false,
        },
      ],
      startDate: '2027-03-01',
    });

    expect(timeline.phases).toHaveLength(4);
    expect(timeline.targetLaunchDate).toBe('2027-04-20');
    expect(timeline.phases.some((p) => p.tasks.some((t) => t.title.includes('Stripe checkout')))).toBe(true);

    const gcalUrl = buildGoogleCalendarUrl({
      title: 'Clothing Store Milestone',
      date: timeline.phases[0].targetDate,
      details: 'Phase 01 milestone',
    });
    expect(gcalUrl).toContain('https://calendar.google.com/calendar/render?');
    expect(gcalUrl).toContain('action=TEMPLATE');

    const ics = buildTimelineIcs({ id: 'tml_1', projectTitle: timeline.projectTitle, phases: timeline.phases });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('END:VCALENDAR');
  });
});
