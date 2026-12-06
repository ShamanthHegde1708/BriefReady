import type { ConfirmedRequirement } from '../types';

export interface TextSpan {
  quote: string;
  startIndex: number;
  endIndex: number;
}

/**
 * Finds the exact substring in originalText matching the regex or literal phrase.
 * Preserves original casing and returns exact character indices.
 */
export function findExactSpan(
  originalText: string,
  pattern: RegExp | string,
  minStartIndex = 0
): TextSpan | null {
  if (!originalText) return null;

  if (typeof pattern === 'string') {
    const lowerText = originalText.toLowerCase();
    const lowerTarget = pattern.toLowerCase();
    const idx = lowerText.indexOf(lowerTarget, minStartIndex);
    if (idx === -1) return null;
    return {
      quote: originalText.slice(idx, idx + pattern.length),
      startIndex: idx,
      endIndex: idx + pattern.length,
    };
  }

  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  regex.lastIndex = minStartIndex;
  const match = regex.exec(originalText);
  if (!match || match[0].length === 0) return null;

  return {
    quote: originalText.slice(match.index, match.index + match[0].length),
    startIndex: match.index,
    endIndex: match.index + match[0].length,
  };
}

/**
 * Finds all non-overlapping exact spans matching a regex in originalText.
 */
export function findAllExactSpans(originalText: string, pattern: RegExp): TextSpan[] {
  const spans: TextSpan[] = [];
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);

  let match: RegExpExecArray | null;
  while ((match = regex.exec(originalText)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    spans.push({
      quote: originalText.slice(match.index, match.index + match[0].length),
      startIndex: match.index,
      endIndex: match.index + match[0].length,
    });
  }

  return spans;
}

/**
 * Validates that every confirmed requirement is grounded in an exact,
 * non-empty substring of the original client request.
 */
export function validateConfirmedRequirements(
  originalText: string,
  items: ConfirmedRequirement[]
): ConfirmedRequirement[] {
  return items.filter((item) => {
    if (item.isManual) return true;
    if (!item.quote || item.startIndex < 0 || item.endIndex <= item.startIndex) {
      return false;
    }
    const slice = originalText.slice(item.startIndex, item.endIndex);
    return slice === item.quote;
  });
}

/**
 * Detects whether a request contains sufficient project signal to analyze.
 */
export function checkInputSufficiency(rawText: string): {
  sufficient: boolean;
  reason?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      sufficient: false,
      reason: 'No client message was provided. Paste the request text to analyze.',
    };
  }

  const words = trimmed.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w));
  if (trimmed.length < 15 || words.length < 3) {
    return {
      sufficient: false,
      reason:
        'This input is too short to extract reliable project requirements. Paste the full client message (at least a complete sentence describing what they want built).',
    };
  }

  const alphaRatio = (trimmed.match(/[a-zA-Z]/g)?.length ?? 0) / trimmed.length;
  if (alphaRatio < 0.35) {
    return {
      sufficient: false,
      reason:
        'The input does not appear to contain readable project instructions. Paste a written client request in plain text.',
    };
  }

  return { sufficient: true };
}
