import type {
  ClientQuestion,
  MissingDecision,
  QuestionPriority,
  UnclearRequirement,
  VagueWordMatch,
} from '../types';

function assignMissingPriority(topic: string): QuestionPriority {
  const lower = topic.toLowerCase();
  if (
    lower.includes('page') ||
    lower.includes('catalogue') ||
    lower.includes('budget') ||
    lower.includes('timeline') ||
    lower.includes('deadline') ||
    lower.includes('launch') ||
    lower.includes('acceptance')
  ) {
    return 'high';
  }
  if (
    lower.includes('content') ||
    lower.includes('description') ||
    lower.includes('hosting') ||
    lower.includes('deployment') ||
    lower.includes('audience')
  ) {
    return 'medium';
  }
  return 'low';
}

function assignUnclearPriority(phrase: string): QuestionPriority {
  const lower = phrase.toLowerCase();
  if (
    lower.includes('asap') ||
    lower.includes('quickly') ||
    lower.includes('soon') ||
    lower.includes('payment') ||
    lower.includes('feature') ||
    lower.includes('integration')
  ) {
    return 'high';
  }
  if (
    lower.includes('modern') ||
    lower.includes('design') ||
    lower.includes('affordable') ||
    lower.includes('simple')
  ) {
    return 'medium';
  }
  return 'low';
}

export function generateClientQuestions(
  unclear: UnclearRequirement[],
  missing: MissingDecision[],
  vagueWords: VagueWordMatch[]
): ClientQuestion[] {
  const questions: ClientQuestion[] = [];
  const seenQuestions = new Set<string>();

  const pushQuestion = (q: ClientQuestion) => {
    const normalized = q.question.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seenQuestions.has(normalized)) return;
    seenQuestions.add(normalized);
    questions.push(q);
  };

  for (const item of unclear) {
    pushQuestion({
      id: `q-unc-${item.id}`,
      priority: assignUnclearPriority(item.phrase),
      question: item.clarificationNeeded,
      context: `Clarifies "${item.phrase}"`,
      sourceType: 'unclear',
    });
  }

  for (const item of missing) {
    let questionText = `Could you confirm ${item.topic.toLowerCase()}?`;
    const lower = item.topic.toLowerCase();
    if (lower.includes('catalogue') || lower.includes('product pages')) {
      questionText =
        'How many product pages or total products do you expect in your catalogue at launch?';
    } else if (lower.includes('number of pages')) {
      questionText =
        'How many pages or core screens should the project include?';
    } else if (lower.includes('descriptions') || lower.includes('images')) {
      questionText =
        'Who will provide the product descriptions, product photography, and written page copy?';
    } else if (lower.includes('content responsibility')) {
      questionText =
        'Who will provide the final website copy, images, and brand assets?';
    } else if (lower.includes('budget')) {
      questionText =
        'Do you have a target budget range allocated for this project?';
    } else if (lower.includes('hosting')) {
      questionText =
        'Who will handle domain registration, hosting setup, and production deployment?';
    } else if (lower.includes('revision')) {
      questionText =
        'How many rounds of design and feedback revisions should be included in the scope?';
    } else if (lower.includes('acceptance')) {
      questionText =
        'What specific criteria need to be met for you to consider the project complete and ready for launch?';
    } else if (lower.includes('audience')) {
      questionText =
        'Who is the primary target audience or customer profile for this project?';
    } else if (lower.includes('timeline') || lower.includes('launch')) {
      questionText =
        'What is your target launch date or preferred timeline for delivery?';
    }

    pushQuestion({
      id: `q-mis-${item.id}`,
      priority: assignMissingPriority(item.topic),
      question: questionText,
      context: `Missing decision: ${item.topic}`,
      sourceType: 'missing',
    });
  }

  for (const vw of vagueWords) {
    pushQuestion({
      id: `q-vag-${vw.id}`,
      priority: assignUnclearPriority(vw.phrase),
      question: vw.suggestedQuestion,
      context: `Vague wording: "${vw.phrase}"`,
      sourceType: 'vague',
    });
  }

  const order: Record<QuestionPriority, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };

  return questions.sort((a, b) => order[a.priority] - order[b.priority]);
}

export function formatClientClarificationMessage(
  questions: ClientQuestion[]
): string {
  const high = questions.filter((q) => q.priority === 'high');
  const medium = questions.filter((q) => q.priority === 'medium');
  const low = questions.filter((q) => q.priority === 'low');

  const lines: string[] = [
    'Hi there,',
    '',
    'Thank you for sharing your project request! Before we begin work and lock in an accurate scope and timeline, I want to make sure we are completely aligned on a few key details:',
    '',
  ];

  let idx = 1;
  if (high.length > 0) {
    lines.push('Essential Before Starting:');
    for (const q of high) {
      lines.push(`${idx}. ${q.question}`);
      idx += 1;
    }
    lines.push('');
  }

  if (medium.length > 0) {
    lines.push('For Scope & Planning:');
    for (const q of medium) {
      lines.push(`${idx}. ${q.question}`);
      idx += 1;
    }
    lines.push('');
  }

  if (low.length > 0) {
    lines.push('For Final Refinement:');
    for (const q of low) {
      lines.push(`${idx}. ${q.question}`);
      idx += 1;
    }
    lines.push('');
  }

  lines.push(
    'Once you confirm these points, I will finalize the project brief and share clear next steps.',
    '',
    'Best regards,'
  );

  return lines.join('\n');
}
