/**
 * BPB-LMS-QUIZ-MODEL D2 - pure policy helper (no I/O, no clock).
 *
 * Verdicts for the quiz model: one scoped delivery anchor (FR-001),
 * publication readiness over versioned policies and exact point totals
 * (FR-002, FR-003), learner projection without keys (FR-004), explanation
 * disclosure only by published policy (FR-005), deterministic version-bound
 * order (FR-006), the versioned attempt lifecycle (FR-007) and server-side
 * attempt allocation within the allowance (FR-008).
 *
 * Callers pass already-scoped facts and the server instant; this module grants
 * no authority by itself and never reads a client clock or attempt number.
 * Spec: features/feature-71-lms-quiz-model.md.
 */
import {
  parseExactDecimal,
  sumExactDecimals,
} from '../assessments/lms-quiz-exact-decimal.helper';

// ---------------------------------------------------------------- FR-001 anchor
export interface QuizAnchorFacts {
  offeringId?: string | null;
  classId?: string | null;
  subjectId?: string | null;
  /** Leaf school of the class (null when the class is not in the tenant). */
  classOrganizationId?: string | null;
  /** Leaf school of the subject's department (null when unresolvable). */
  subjectOrganizationId?: string | null;
}

export type AnchorVerdict =
  | { ok: true; kind: 'CLASS_SUBJECT'; organizationId: string }
  | { ok: false; code: 'QUIZ_ANCHOR_INVALID'; reason: string };

/**
 * Exactly one anchor: an offering, or a class-plus-subject composite whose
 * members share one leaf school. A tertiary offering has no leaf-school column
 * in the current schema, so it cannot be scoped and stays refused (open
 * question) rather than being guessed tenant-wide.
 */
export function verifyQuizAnchor(facts: QuizAnchorFacts): AnchorVerdict {
  const hasOffering = !!facts.offeringId;
  const hasClass = !!facts.classId;
  const hasSubject = !!facts.subjectId;
  if (!hasOffering && !hasClass && !hasSubject) return anchorFail('NO_ANCHOR');
  if (hasOffering && (hasClass || hasSubject))
    return anchorFail('MULTIPLE_ANCHORS');
  if (hasOffering) return anchorFail('OFFERING_SCOPE_UNRESOLVED');
  if (!hasClass || !hasSubject) return anchorFail('INCOMPLETE_COMPOSITE');
  const classOrg = facts.classOrganizationId ?? null;
  const subjectOrg = facts.subjectOrganizationId ?? null;
  if (!classOrg || !subjectOrg) return anchorFail('ANCHOR_NOT_IN_SCOPE');
  if (classOrg !== subjectOrg) return anchorFail('CROSS_SCHOOL');
  return { ok: true, kind: 'CLASS_SUBJECT', organizationId: classOrg };
}

function anchorFail(reason: string): AnchorVerdict {
  return { ok: false, code: 'QUIZ_ANCHOR_INVALID', reason };
}

// ------------------------------------------------- FR-002/FR-003 publication
export interface PolicyFacts {
  max_score: string;
  score_unit: string;
  score_precision: number;
  scoring_policy_ref: string;
  publication_policy_ref: string;
  timing_policy_ref: string;
  accommodation_policy_ref: string;
  attempts_allowed: number;
  attempt_policy_ref: string;
  delivery_policy_ref: string;
  integrity_policy_ref: string;
  explanation_policy: string;
  duration_seconds: number;
  opens_at: Date;
  closes_at: Date;
  opens_inclusive: boolean;
  closes_inclusive: boolean;
  local_timezone: string;
  calendar_version: string;
}

export interface ReadinessQuestion {
  id: string;
  points: string;
  /** True when the rubric version permits a zero-point question. */
  zero_points_permitted: boolean;
  has_text_alternative: boolean;
  /** Protected key or rubric reference exists for this question version. */
  has_key: boolean;
}

export interface ReadinessFacts {
  policy: PolicyFacts | null;
  questions: readonly ReadinessQuestion[];
  creatorAuthorityCurrent: boolean;
}

export type ReadinessVerdict =
  | { ok: true }
  | { ok: false; code: 'QUIZ_PUBLICATION_REFUSED'; missing: string[] };

const REF_FIELDS: Array<[keyof PolicyFacts, string]> = [
  ['scoring_policy_ref', 'SCORING_POLICY'],
  ['publication_policy_ref', 'PUBLICATION_POLICY'],
  ['timing_policy_ref', 'TIMING_POLICY'],
  ['accommodation_policy_ref', 'ACCOMMODATION_POLICY'],
  ['attempt_policy_ref', 'ATTEMPT_POLICY'],
  ['delivery_policy_ref', 'DELIVERY_POLICY'],
  ['integrity_policy_ref', 'INTEGRITY_POLICY'],
];

/** Every missing publication input, listed (never only the first). */
export function assessPublicationReadiness(
  facts: ReadinessFacts,
): ReadinessVerdict {
  const missing: string[] = [];
  const policy = facts.policy;
  if (!policy) {
    missing.push(
      ...REF_FIELDS.map(([, label]) => label),
      'SCORE',
      'AVAILABILITY_INTERVAL',
    );
  } else {
    for (const [field, label] of REF_FIELDS) {
      const value = policy[field];
      if (typeof value !== 'string' || value.trim() === '') missing.push(label);
    }
    const max = parseExactDecimal(policy.max_score);
    if (max === null || max <= 0n || !policy.score_unit?.trim())
      missing.push('SCORE');
    if (
      !Number.isInteger(policy.attempts_allowed) ||
      policy.attempts_allowed < 1
    ) {
      missing.push('ATTEMPT_ALLOWANCE');
    }
    if (
      !Number.isInteger(policy.duration_seconds) ||
      policy.duration_seconds < 1
    ) {
      missing.push('DURATION');
    }
    if (!intervalUnambiguous(policy)) missing.push('AVAILABILITY_INTERVAL');
    if (max !== null && !pointsReconcile(facts.questions, max))
      missing.push('POINTS_RECONCILED');
  }
  if (facts.questions.length === 0) missing.push('QUESTIONS');
  if (facts.questions.some((q) => !q.has_text_alternative))
    missing.push('TEXT_ALTERNATIVE');
  if (facts.questions.some((q) => !q.has_key)) missing.push('KEY_REFERENCES');
  if (
    facts.questions.some((q) => isZero(q.points) && !q.zero_points_permitted)
  ) {
    missing.push('ZERO_POINTS_NOT_PERMITTED');
  }
  if (!facts.creatorAuthorityCurrent) missing.push('CREATOR_AUTHORITY');
  return missing.length
    ? { ok: false, code: 'QUIZ_PUBLICATION_REFUSED', missing }
    : { ok: true };
}

function isZero(points: string): boolean {
  return parseExactDecimal(points) === 0n;
}

/** Exact component total equals the maximum (no floating point). */
export function pointsReconcile(
  questions: readonly { points: string }[],
  max: bigint,
): boolean {
  const total = sumExactDecimals(questions.map((q) => q.points));
  return total !== null && total === max;
}

function intervalUnambiguous(p: PolicyFacts): boolean {
  return (
    p.opens_at instanceof Date &&
    p.closes_at instanceof Date &&
    p.closes_at.getTime() > p.opens_at.getTime() &&
    typeof p.opens_inclusive === 'boolean' &&
    typeof p.closes_inclusive === 'boolean' &&
    !!p.local_timezone?.trim() &&
    !!p.calendar_version?.trim()
  );
}

/** Server instant inside the availability interval under its boundary rules. */
export function withinAvailability(
  p: Pick<
    PolicyFacts,
    'opens_at' | 'closes_at' | 'opens_inclusive' | 'closes_inclusive'
  >,
  now: Date,
): boolean {
  const t = now.getTime();
  const open = p.opens_at.getTime();
  const close = p.closes_at.getTime();
  const afterOpen = p.opens_inclusive ? t >= open : t > open;
  const beforeClose = p.closes_inclusive ? t <= close : t < close;
  return afterOpen && beforeClose;
}

export * from './graph-lms-quiz-model-attempt-policy-helper';
