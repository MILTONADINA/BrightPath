/**
 * Typed question payload models (schema v1, FR-003). Each type builds exactly
 * the keys the backend schema permits, so no editor can send another type's
 * fields (type confusion is refused server-side with QUESTION_SCHEMA_INVALID).
 */
import type { LmsQuizQuestionType } from '@/lib/api/lms/lms-quiz.fetch';

export interface LabeledEntry {
  id: string;
  text: string;
}

export interface QuestionDraftPayload {
  options: LabeledEntry[];
  allowMultiple: boolean;
  maxLength: string;
  left: LabeledEntry[];
  right: LabeledEntry[];
  template: string;
}

export const QUESTION_TYPE_LABELS: Record<LmsQuizQuestionType, string> = {
  MULTIPLE_CHOICE: 'Multiple choice',
  TRUE_FALSE: 'True / false',
  SHORT_ANSWER: 'Short answer',
  ESSAY: 'Essay',
  MATCHING: 'Matching',
  FILL_IN_THE_BLANK: 'Fill in the blank',
};

export const MAX_LENGTH_BOUNDS: Partial<Record<LmsQuizQuestionType, number>> = {
  SHORT_ANSWER: 1000,
  ESSAY: 65536,
};

export function emptyPayload(): QuestionDraftPayload {
  return {
    options: [
      { id: 'o1', text: '' },
      { id: 'o2', text: '' },
    ],
    allowMultiple: false,
    maxLength: '',
    left: [
      { id: 'l1', text: '' },
      { id: 'l2', text: '' },
    ],
    right: [
      { id: 'r1', text: '' },
      { id: 'r2', text: '' },
    ],
    template: '',
  };
}

/** Next unused id with the given prefix (o3, l3, r3 ...). */
export function nextEntryId(prefix: string, entries: readonly LabeledEntry[]): string {
  let n = entries.length + 1;
  while (entries.some((e) => e.id === `${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

/** `{{blank_id}}` tokens in a fill-in-the-blank template (mirrors the backend). */
export function templateBlankIds(template: string): string[] {
  return [...template.matchAll(/\{\{([A-Za-z0-9_-]{1,64})\}\}/g)].map((m) => m[1]);
}

function list(entries: LabeledEntry[]) {
  return entries.map((e) => ({ id: e.id, text: e.text.trim() }));
}

/** The exact payload for one type; nothing from the other types leaks in. */
export function buildPayload(type: LmsQuizQuestionType, draft: QuestionDraftPayload): Record<string, unknown> {
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return { options: list(draft.options), allow_multiple: draft.allowMultiple };
    case 'TRUE_FALSE':
      return {};
    case 'SHORT_ANSWER':
    case 'ESSAY':
      return { max_length: /^\d{1,6}$/.test(draft.maxLength) ? Number.parseInt(draft.maxLength, 10) : draft.maxLength };
    case 'MATCHING':
      return { left: list(draft.left), right: list(draft.right) };
    case 'FILL_IN_THE_BLANK':
      return { template: draft.template, blanks: [...new Set(templateBlankIds(draft.template))].map((id) => ({ id })) };
  }
}

/** Client-side hints with the same path vocabulary the backend reports. */
export function payloadProblems(type: LmsQuizQuestionType, draft: QuestionDraftPayload): string[] {
  const problems: string[] = [];
  const emptyIn = (path: string, entries: LabeledEntry[]) =>
    entries.forEach((e, i) => {
      if (e.text.trim() === '') problems.push(`${path}[${i}].text is empty`);
    });
  if (type === 'MULTIPLE_CHOICE') {
    if (draft.options.length < 2 || draft.options.length > 20) problems.push('payload.options needs 2-20 options');
    emptyIn('payload.options', draft.options);
  }
  if (type === 'SHORT_ANSWER' || type === 'ESSAY') {
    const max = MAX_LENGTH_BOUNDS[type] as number;
    const ok = /^\d{1,6}$/.test(draft.maxLength) && Number.parseInt(draft.maxLength, 10) >= 1 && Number.parseInt(draft.maxLength, 10) <= max;
    if (!ok) problems.push(`payload.max_length must be a whole number 1-${max}`);
  }
  if (type === 'MATCHING') {
    emptyIn('payload.left', draft.left);
    emptyIn('payload.right', draft.right);
    if (draft.left.length !== draft.right.length) problems.push('payload.right must have as many entries as payload.left');
  }
  if (type === 'FILL_IN_THE_BLANK') {
    const ids = templateBlankIds(draft.template);
    if (draft.template.trim() === '') problems.push('payload.template is empty');
    else if (ids.length === 0) problems.push('payload.template needs at least one {{blank}}');
    if (new Set(ids).size !== ids.length) problems.push('payload.template repeats a blank id');
  }
  return problems;
}
