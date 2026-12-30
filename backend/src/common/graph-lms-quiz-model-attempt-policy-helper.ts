/**
 * BPB-LMS-QUIZ-MODEL D2 - pure attempt, order and disclosure verdicts.
 *
 * FR-004 learner projection allowlist, FR-005 explanation disclosure, FR-006
 * version-bound order, FR-007 attempt lifecycle and FR-008 allocation. No I/O,
 * no clock: callers pass the server instant and already-scoped facts.
 */

// ------------------------------------------------------- FR-004 projection
/** The only question fields a learner payload may carry (allowlist). */
export const LEARNER_QUESTION_FIELDS = [
  'id',
  'question_type',
  'version_no',
  'prompt',
  'points',
  'payload',
  'accessibility',
] as const;

export interface LearnerQuestionView {
  id: string;
  question_type: string;
  version_no: number;
  prompt: string;
  points: string;
  payload: unknown;
  accessibility: unknown;
  explanation?: string;
}

/**
 * Copy only allowlisted fields so a key, rubric or any future column added to
 * a question row can never be serialized into a learner payload by accident.
 */
export function projectLearnerQuestion(
  row: Record<string, unknown>,
): LearnerQuestionView {
  const view: Record<string, unknown> = {};
  for (const field of LEARNER_QUESTION_FIELDS) view[field] = row[field];
  return view as unknown as LearnerQuestionView;
}

/** Canary scan: true when any canary string occurs anywhere in a payload. */
export function payloadContainsCanary(
  payload: unknown,
  canaries: readonly string[],
): boolean {
  const text = JSON.stringify(payload, (_k, v: unknown) =>
    typeof v === 'bigint' ? v.toString() : v,
  );
  return canaries.some((canary) => text.includes(canary));
}

// ------------------------------------------------------ FR-005 disclosure
export const EXPLANATION_POLICIES = [
  'NEVER',
  'AFTER_WINDOW_CLOSE',
  'AFTER_RESULT_RELEASE',
] as const;
export type ExplanationPolicy = (typeof EXPLANATION_POLICIES)[number];

export interface DisclosureFacts {
  explanation_policy: string;
  closes_at: Date;
  closes_inclusive: boolean;
  /** A released result reference exists (the result aggregate is out of scope). */
  resultReleased: boolean;
}

/**
 * Explanations are disclosed only when the exact published policy opens them.
 * Submission is not an input at all: submitting grants nothing by itself.
 * Keys and results are never disclosed through this path.
 */
export function explanationDisclosed(
  facts: DisclosureFacts,
  now: Date,
): boolean {
  switch (facts.explanation_policy) {
    case 'AFTER_WINDOW_CLOSE': {
      const close = facts.closes_at.getTime();
      return facts.closes_inclusive
        ? now.getTime() > close
        : now.getTime() >= close;
    }
    case 'AFTER_RESULT_RELEASE':
      return facts.resultReleased;
    default:
      return false;
  }
}

// ------------------------------------------------------------ FR-006 order
export interface OrderEntry {
  question_id: string;
  question_version: number;
}

export type OrderVerdict =
  | { ok: true; order: OrderEntry[] }
  | { ok: false; code: 'QUESTION_SCHEMA_INVALID'; reason: string };

/**
 * A reorder must name every current question exactly once. The resulting
 * order is the requested sequence bound to each question's current version.
 */
export function bindQuestionOrder(
  requested: readonly string[],
  current: ReadonlyArray<{ id: string; version_no: number }>,
): OrderVerdict {
  const versions = new Map(current.map((q) => [q.id, q.version_no]));
  if (
    requested.length !== versions.size ||
    new Set(requested).size !== requested.length
  ) {
    return {
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      reason: 'ORDER_NOT_A_PERMUTATION',
    };
  }
  const order: OrderEntry[] = [];
  for (const id of requested) {
    const version = versions.get(id);
    if (version === undefined) {
      return {
        ok: false,
        code: 'QUESTION_SCHEMA_INVALID',
        reason: 'ORDER_UNKNOWN_QUESTION',
      };
    }
    order.push({ question_id: id, question_version: version });
  }
  return { ok: true, order };
}

/** Parse a stored version order; malformed snapshots read as empty. */
export function readVersionOrder(stored: unknown): OrderEntry[] {
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (e): e is OrderEntry =>
      typeof e === 'object' &&
      e !== null &&
      typeof (e as OrderEntry).question_id === 'string' &&
      Number.isInteger((e as OrderEntry).question_version),
  );
}

// -------------------------------------------------------- FR-007 lifecycle
export const ATTEMPT_STATUSES = [
  'AUTHORIZED',
  'IN_PROGRESS',
  'SUBMITTED',
  'AUTO_SUBMITTED',
  'EXPIRED',
  'ABANDONED',
  'CONFLICTED',
  'INVALIDATED',
] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

const TRANSITIONS: Record<AttemptStatus, readonly AttemptStatus[]> = {
  AUTHORIZED: ['IN_PROGRESS', 'EXPIRED', 'ABANDONED', 'INVALIDATED'],
  IN_PROGRESS: [
    'SUBMITTED',
    'AUTO_SUBMITTED',
    'EXPIRED',
    'ABANDONED',
    'CONFLICTED',
    'INVALIDATED',
  ],
  CONFLICTED: ['SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED', 'INVALIDATED'],
  SUBMITTED: ['INVALIDATED'],
  AUTO_SUBMITTED: ['INVALIDATED'],
  EXPIRED: ['INVALIDATED'],
  ABANDONED: ['INVALIDATED'],
  INVALIDATED: [],
};

/** Grading or result publication is never a lifecycle actor. */
export function attemptTransitionAllowed(
  from: AttemptStatus,
  to: AttemptStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Statuses in which a learner may still save answer entries. */
export function attemptAcceptsSaves(
  status: string,
  deadline: Date,
  now: Date,
): boolean {
  return (
    (status === 'AUTHORIZED' || status === 'IN_PROGRESS') &&
    now.getTime() < deadline.getTime()
  );
}

// ------------------------------------------------------- FR-008 allocation
export type AllocationVerdict =
  | { ok: true; attemptNo: number }
  | { ok: false; code: 'ATTEMPT_ALLOWANCE_EXHAUSTED' };

/**
 * The server picks the next attempt number from the learner's existing
 * attempts on the quiz; any caller-supplied number is not an input.
 */
export function allocateAttemptNumber(
  existingAttemptNos: readonly number[],
  allowance: number,
): AllocationVerdict {
  const used = existingAttemptNos.length;
  if (used >= allowance)
    return { ok: false, code: 'ATTEMPT_ALLOWANCE_EXHAUSTED' };
  const next =
    (existingAttemptNos.length ? Math.max(...existingAttemptNos) : 0) + 1;
  return next > allowance
    ? { ok: false, code: 'ATTEMPT_ALLOWANCE_EXHAUSTED' }
    : { ok: true, attemptNo: next };
}

/** Server deadline: the earlier of start + duration and the window close. */
export function attemptDeadline(
  start: Date,
  durationSeconds: number,
  closesAt: Date,
): Date {
  const byDuration = start.getTime() + durationSeconds * 1000;
  return new Date(Math.min(byDuration, closesAt.getTime()));
}
