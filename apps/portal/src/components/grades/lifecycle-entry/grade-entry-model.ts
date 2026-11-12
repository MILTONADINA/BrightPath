/**
 * Pure helpers of the grade draft/submit lifecycle screen (FR-004, FR-006,
 * FR-018). No React here, so the rules are testable in isolation.
 *
 * - A blank field is "not entered" (null) and is never coerced to 0.
 * - Scores are compared as exact decimal strings, never as binary floats.
 * - Only the PUBLISHED state is ever labelled published; every other or
 *   unknown state is labelled "not published".
 */
import {
  GRADE_COHORT_MAX,
  GRADE_DECIMAL_PATTERN,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';

export const NOT_ENTERED_LABEL = 'Not entered';

export interface LifecycleLearner {
  learnerId: string;
  label: string;
}

export type ScoreValidation =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

function splitDecimal(value: string): [string, string] {
  const [whole, fraction = ''] = value.split('.');
  return [whole.replace(/^0+(?=\d)/, ''), fraction.replace(/0+$/, '')];
}

/** Exact comparison of two unsigned decimal strings: -1, 0 or 1. */
export function compareDecimalStrings(a: string, b: string): number {
  const [aw, af] = splitDecimal(a);
  const [bw, bf] = splitDecimal(b);
  if (aw.length !== bw.length) return aw.length < bw.length ? -1 : 1;
  if (aw !== bw) return aw < bw ? -1 : 1;
  const width = Math.max(af.length, bf.length);
  const ap = af.padEnd(width, '0');
  const bp = bf.padEnd(width, '0');
  if (ap === bp) return 0;
  return ap < bp ? -1 : 1;
}

/** Normalize a server maximum (decimal string or number) to an exact string. */
export function toExactMaximum(raw: unknown): string | null {
  if (typeof raw === 'string' && GRADE_DECIMAL_PATTERN.test(raw.trim())) {
    return raw.trim();
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const text = String(raw);
    return GRADE_DECIMAL_PATTERN.test(text) ? text : null;
  }
  return null;
}

/**
 * Validate one typed score against the bound maximum. Blank means "not
 * entered" (null). The server re-validates; this check is for UX only.
 */
export function validateScoreInput(
  raw: string,
  maxValue: string | null,
): ScoreValidation {
  const text = raw.trim();
  if (text === '') return { ok: true, value: null };
  if (!GRADE_DECIMAL_PATTERN.test(text)) {
    return {
      ok: false,
      error: 'Enter a number of 0 or more, with at most 4 decimal places',
    };
  }
  if (maxValue === null) {
    return { ok: false, error: 'The maximum score is not available; reload' };
  }
  if (compareDecimalStrings(text, maxValue) > 0) {
    return { ok: false, error: `Must be at most ${maxValue}` };
  }
  return { ok: true, value: text };
}

/** Stable key of an authored payload; the same key reuses the same intent. */
export function draftPayloadKey(
  value: string | null,
  baseVersion: number | null,
  draftedMax: string,
): string {
  return JSON.stringify([value, baseVersion, draftedMax]);
}

const STATE_LABELS: Record<string, string> = {
  DRAFT: 'Draft · pending, not published',
  SUBMITTED: 'Submitted · pending review, not published',
  RETURNED: 'Returned for changes · not published',
  MODERATED: 'Moderated · pending approval, not published',
  APPROVED: 'Approved · pending publication, not published',
  REJECTED: 'Rejected · not published',
  PUBLISHED: 'Published',
  WITHDRAWN: 'Withdrawn · not published',
};

/** Human label of a server state; unknown states are never "published". */
export function gradeStateLabel(view: GradeVersionView | null): string {
  if (!view) return NOT_ENTERED_LABEL;
  return STATE_LABELS[view.state] ?? 'Unknown state · not published';
}

export function isPublished(view: GradeVersionView | null): boolean {
  return view?.state === 'PUBLISHED';
}

/** The authored score of a version, or the explicit "Not entered" label. */
export function displayScore(view: GradeVersionView | null): string {
  if (!view || view.value_status === 'NOT_ENTERED' || view.value === null) {
    return NOT_ENTERED_LABEL;
  }
  return view.value;
}

/** States in which the author may append another draft (backend DRAFTABLE_STATES). */
export function isDraftable(view: GradeVersionView | null): boolean {
  return !view || ['DRAFT', 'RETURNED', 'REJECTED'].includes(view.state);
}

/** Pick the newer of two versions of the same learner grade. */
export function newerVersion(
  a: GradeVersionView | null | undefined,
  b: GradeVersionView | null | undefined,
): GradeVersionView | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return b.version > a.version ? b : a;
}

export interface SubmitReadiness {
  ready: boolean;
  notEntered: number;
  notDraft: number;
  unsaved: number;
}

/**
 * Advisory completeness for the submit button. The server is authoritative
 * (GRADE.SUBMISSION.INCOMPLETE); this only avoids a pointless request.
 */
export function submitReadiness(
  learners: readonly LifecycleLearner[],
  current: (learnerId: string) => GradeVersionView | null,
  hasUnsavedEdit: (learnerId: string) => boolean,
): SubmitReadiness {
  let notEntered = 0;
  let notDraft = 0;
  let unsaved = 0;
  for (const { learnerId } of learners) {
    const view = current(learnerId);
    if (!view || view.value === null) notEntered += 1;
    else if (view.state !== 'DRAFT') notDraft += 1;
    if (hasUnsavedEdit(learnerId)) unsaved += 1;
  }
  const ready =
    learners.length > 0 &&
    learners.length <= GRADE_COHORT_MAX &&
    notEntered === 0 &&
    notDraft === 0 &&
    unsaved === 0;
  return { ready, notEntered, notDraft, unsaved };
}
