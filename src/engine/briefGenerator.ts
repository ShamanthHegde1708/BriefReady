import type {
  BriefSection,
  ConfirmedRequirement,
  DeliverableItem,
  MissingDecision,
  UnclearRequirement,
} from '../types';

const TBD = 'To be confirmed';

export function generateBriefSections(
  confirmed: ConfirmedRequirement[],
  unclear: UnclearRequirement[],
  missing: MissingDecision[]
): BriefSection[] {
  const byCat = (cats: ConfirmedRequirement['category'][]) =>
    confirmed.filter((c) => cats.includes(c.category));

  const overviewItems = confirmed
    .filter(
      (c) =>
        c.category === 'Pages' ||
        c.category === 'Features' ||
        c.category === 'Constraints'
    )
    .slice(0, 3)
    .map((c) => `${c.title} (Source: "${c.quote}")`);

  const scopeItems = byCat(['Pages', 'Constraints']).map(
    (c) => `${c.title} — "${c.quote}"`
  );

  const deliverableItems = byCat(['Pages', 'Features', 'Constraints']).map(
    (c) => c.title
  );

  const featureItems = byCat(['Features']).map(
    (c) => `${c.title} (Source: "${c.quote}")`
  );

  const timelineItems = byCat(['Deadline']).map(
    (c) => `${c.title} (Source: "${c.quote}")`
  );

  const responsibilityItems = byCat(['Content', 'Responsibilities']).map(
    (c) => `${c.title} (Source: "${c.quote}")`
  );

  const constraintItems = byCat(['Constraints', 'Budget']).map(
    (c) => `${c.title} (Source: "${c.quote}")`
  );

  const outstandingItems: string[] = [
    ...unclear.map((u) => `Clarify "${u.phrase}" — ${u.clarificationNeeded}`),
    ...missing.map((m) => `Confirm ${m.topic} — ${m.description}`),
  ];

  return [
    {
      id: 'brief-overview',
      key: 'overview',
      number: '01',
      title: 'Project Overview',
      items:
        overviewItems.length > 0
          ? overviewItems
          : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-scope',
      key: 'confirmedScope',
      number: '02',
      title: 'Confirmed Scope',
      items: scopeItems.length > 0 ? scopeItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-deliverables',
      key: 'deliverables',
      number: '03',
      title: 'Deliverables',
      items: deliverableItems.length > 0 ? deliverableItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-features',
      key: 'confirmedFeatures',
      number: '04',
      title: 'Confirmed Features',
      items: featureItems.length > 0 ? featureItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-timeline',
      key: 'timeline',
      number: '05',
      title: 'Timeline',
      items: timelineItems.length > 0 ? timelineItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-responsibilities',
      key: 'responsibilities',
      number: '06',
      title: 'Content and Responsibilities',
      items: responsibilityItems.length > 0 ? responsibilityItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-constraints',
      key: 'constraints',
      number: '07',
      title: 'Constraints',
      items: constraintItems.length > 0 ? constraintItems : [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-acceptance',
      key: 'acceptanceCriteria',
      number: '08',
      title: 'Acceptance Criteria',
      items: [TBD],
      emptyFallback: TBD,
    },
    {
      id: 'brief-outstanding',
      key: 'outstandingDecisions',
      number: '09',
      title: 'Outstanding Decisions',
      items:
        outstandingItems.length > 0
          ? outstandingItems
          : ['No outstanding decisions detected.'],
      emptyFallback: TBD,
    },
  ];
}

export function generateDeliverables(
  confirmed: ConfirmedRequirement[],
  unclear: UnclearRequirement[],
  missing: MissingDecision[]
): {
  deliverables: DeliverableItem[];
  pendingDeliverables: DeliverableItem[];
} {
  const deliverables: DeliverableItem[] = [];
  const seenNames = new Set<string>();

  for (const req of confirmed) {
    // Only Pages, Features, and technical/experience Constraints represent build deliverables.
    // Brand/asset/timeline statements like "Logo will be shared later" are responsibilities, not build deliverables.
    if (
      req.category === 'Pages' ||
      req.category === 'Features' ||
      req.category === 'Constraints'
    ) {
      // Skip non-deliverable business context like "Clothing brand"
      if (req.title.toLowerCase().startsWith('business context:')) continue;

      const deliverableName = req.title.replace(/^Requirement:\s*/i, '');
      const key = deliverableName.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      deliverables.push({
        id: `del-${req.id}`,
        name: deliverableName,
        description: `Explicitly requested by client ("${req.quote}").`,
        status: 'Confirmed',
        checked: false,
        quote: req.quote,
        isPendingConfirmation: false,
      });
    }
  }

  const pendingDeliverables: DeliverableItem[] = [];

  for (const item of unclear) {
    if (
      /feature|design|payment|integration|page|portal|dashboard|system/i.test(
        item.phrase
      )
    ) {
      pendingDeliverables.push({
        id: `pend-unc-${item.id}`,
        name: `Clarify scope for "${item.phrase}"`,
        description: item.clarificationNeeded,
        status: 'Pending Confirmation',
        checked: false,
        isPendingConfirmation: true,
      });
    }
  }

  for (const item of missing) {
    if (
      /page|catalogue|hosting|deployment|content|asset|description/i.test(
        item.topic
      )
    ) {
      pendingDeliverables.push({
        id: `pend-mis-${item.id}`,
        name: item.topic,
        description: item.description,
        status: 'Pending Confirmation',
        checked: false,
        isPendingConfirmation: true,
      });
    }
  }

  return { deliverables, pendingDeliverables };
}
