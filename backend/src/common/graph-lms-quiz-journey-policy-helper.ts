/**
 * BPB-LMS-QUIZ-JOURNEY (feature 70) policy-input boundary (D2). Pure decisions only: no I/O,
 * no clock reads. Every instant is passed in by the caller and is always SERVER time; a client
 * clock value is evidence and never an input to any decision here (FR-002, SC-002).
 *
 * BP-BLUEPRINT-0657-001 (FR-001): publication readiness, one function per check.
 * BP-BLUEPRINT-0658-001 (FR-002): attempt authorization, deadline, answer-save and submit rules.
 */

/** The policy kinds a publication binds. Each must be approved and current (FR-001). */
export const LMS_QUIZ_POLICY_KINDS = [
  'timing',
  'attempt',
  'scoring',
  'accommodation',
  'integrity',
] as const;
export type LmsQuizPolicyKind = (typeof LMS_QUIZ_POLICY_KINDS)[number];

/**
 * The only delivery mode release 1 admits (LB-18 online-only). Proctoring, lockdown and offline
 * delivery are out of scope and are never enabled by publication (FR-001, Out of Scope).
 */
export const LMS_QUIZ_APPROVED_MODES: readonly string[] = ['online'];

export type LmsQuizPublishReasonClass =
  'accessibility' | 'policy' | 'window' | 'authority' | 'cohort' | 'mode';

export interface LmsQuizPublishReason {
  class: LmsQuizPublishReasonClass;
  /** Stable machine detail, e.g. MISSING_ACCESSIBLE_ALTERNATIVE or POLICY_NOT_APPROVED. */
  detail: string;
  /** Opaque reference to the failing item (question id, policy kind or mode). Never content. */
  ref?: string;
}

export interface LmsQuizDraftQuestion {
  questionId: string;
  questionVersionId: string;
  position: number;
  hasAccessibleAlternative: boolean;
}

export interface LmsQuizDraftPolicy {
  kind: LmsQuizPolicyKind;
  policyVersionId: string;
  approved: boolean;
  /** False when a newer approved version superseded this one (stale rule). */
  current: boolean;
}

export interface LmsQuizWindow {
  /** Canonical instants fixed at publication (server derived from local + tz/calendar). */
  opensAt: Date | null;
  closesAt: Date | null;
  timezone: string | null;
}

export interface LmsQuizPublishInput {
  questions: LmsQuizDraftQuestion[];
  policies: LmsQuizDraftPolicy[];
  window: LmsQuizWindow;
  requestedModes: string[];
  hasLiveAssignment: boolean;
  hasPublishCapability: boolean;
  cohortSize: number;
  now: Date;
}

export function checkAccessibility(
  questions: LmsQuizDraftQuestion[],
): LmsQuizPublishReason[] {
  const reasons: LmsQuizPublishReason[] = [];
  if (questions.length === 0) {
    reasons.push({ class: 'accessibility', detail: 'NO_QUESTIONS' });
  }
  for (const q of questions) {
    if (!q.hasAccessibleAlternative) {
      reasons.push({
        class: 'accessibility',
        detail: 'MISSING_ACCESSIBLE_ALTERNATIVE',
        ref: q.questionId,
      });
    }
  }
  return reasons;
}

export function checkPolicies(
  policies: LmsQuizDraftPolicy[],
): LmsQuizPublishReason[] {
  const reasons: LmsQuizPublishReason[] = [];
  for (const kind of LMS_QUIZ_POLICY_KINDS) {
    const bound = policies.filter((p) => p.kind === kind);
    if (bound.length !== 1) {
      reasons.push({
        class: 'policy',
        detail: bound.length === 0 ? 'POLICY_MISSING' : 'POLICY_AMBIGUOUS',
        ref: kind,
      });
      continue;
    }
    const [policy] = bound;
    if (!policy.approved) {
      reasons.push({
        class: 'policy',
        detail: 'POLICY_NOT_APPROVED',
        ref: kind,
      });
    } else if (!policy.current) {
      reasons.push({ class: 'policy', detail: 'POLICY_STALE', ref: kind });
    }
  }
  return reasons;
}

/** Explicit, unambiguous window: both boundaries, a timezone, opens < closes, closes in future. */
export function checkWindow(
  window: LmsQuizWindow,
  now: Date,
): LmsQuizPublishReason[] {
  const { opensAt, closesAt, timezone } = window;
  if (!opensAt || !closesAt || !timezone) {
    return [{ class: 'window', detail: 'WINDOW_AMBIGUOUS' }];
  }
  if (opensAt.getTime() >= closesAt.getTime()) {
    return [{ class: 'window', detail: 'WINDOW_INVERTED' }];
  }
  if (closesAt.getTime() <= now.getTime()) {
    return [{ class: 'window', detail: 'WINDOW_CLOSED' }];
  }
  return [];
}

export function checkAuthority(
  hasLiveAssignment: boolean,
  hasPublishCapability: boolean,
): LmsQuizPublishReason[] {
  const reasons: LmsQuizPublishReason[] = [];
  if (!hasLiveAssignment) {
    reasons.push({ class: 'authority', detail: 'ASSIGNMENT_STALE' });
  }
  if (!hasPublishCapability) {
    reasons.push({ class: 'authority', detail: 'CAPABILITY_MISSING' });
  }
  return reasons;
}

export function checkCohort(cohortSize: number): LmsQuizPublishReason[] {
  return cohortSize > 0 ? [] : [{ class: 'cohort', detail: 'COHORT_EMPTY' }];
}

export function checkModes(requestedModes: string[]): LmsQuizPublishReason[] {
  return requestedModes
    .filter((mode) => !LMS_QUIZ_APPROVED_MODES.includes(mode))
    .map((mode) => ({
      class: 'mode' as const,
      detail: 'MODE_NOT_APPROVED',
      ref: mode,
    }));
}

/** Every failing reason, never only the first (422 LMS.QUIZ.NOT_PUBLISHABLE lists all). */
export function evaluatePublication(input: LmsQuizPublishInput): {
  ok: boolean;
  reasons: LmsQuizPublishReason[];
} {
  const reasons = [
    ...checkAccessibility(input.questions),
    ...checkPolicies(input.policies),
    ...checkWindow(input.window, input.now),
    ...checkAuthority(input.hasLiveAssignment, input.hasPublishCapability),
    ...checkCohort(input.cohortSize),
    ...checkModes(input.requestedModes),
  ];
  return { ok: reasons.length === 0, reasons };
}

// ---------------------------------------------------------------------------------------------
// FR-002: timed attempts
// ---------------------------------------------------------------------------------------------

export type LmsAttemptStatus =
  'in_progress' | 'submitted' | 'auto_submitted' | 'expired' | 'invalidated';

export const LMS_ATTEMPT_FINAL_STATUSES: readonly LmsAttemptStatus[] = [
  'submitted',
  'auto_submitted',
  'expired',
  'invalidated',
];

export function isFinalAttemptStatus(status: string): boolean {
  return (LMS_ATTEMPT_FINAL_STATUSES as readonly string[]).includes(status);
}

export type LmsAttemptRefusal =
  | 'RELATIONSHIP_NOT_CURRENT'
  | 'NOT_IN_COHORT'
  | 'VERSION_MISMATCH'
  | 'WINDOW_NOT_OPEN'
  | 'WINDOW_CLOSED'
  | 'ALLOWANCE_EXHAUSTED'
  | 'ACTIVE_ATTEMPT_EXISTS';

export interface LmsAttemptAuthorizationInput {
  now: Date;
  opensAt: Date;
  closesAt: Date;
  publishedVersionNo: number;
  requestedVersionNo: number;
  relationshipCurrent: boolean;
  inCohort: boolean;
  allowance: number;
  attemptsUsed: number;
  hasActiveAttempt: boolean;
}

/** Deny without allocating; the first failing rule names the refusal (FR-002). */
export function authorizeAttempt(
  input: LmsAttemptAuthorizationInput,
):
  | { ok: true; attemptNo: number; allowanceRemaining: number }
  | { ok: false; refusal: LmsAttemptRefusal } {
  if (!input.relationshipCurrent)
    return { ok: false, refusal: 'RELATIONSHIP_NOT_CURRENT' };
  if (!input.inCohort) return { ok: false, refusal: 'NOT_IN_COHORT' };
  if (input.requestedVersionNo !== input.publishedVersionNo) {
    return { ok: false, refusal: 'VERSION_MISMATCH' };
  }
  const now = input.now.getTime();
  if (now < input.opensAt.getTime())
    return { ok: false, refusal: 'WINDOW_NOT_OPEN' };
  if (now >= input.closesAt.getTime())
    return { ok: false, refusal: 'WINDOW_CLOSED' };
  if (input.hasActiveAttempt)
    return { ok: false, refusal: 'ACTIVE_ATTEMPT_EXISTS' };
  if (input.attemptsUsed >= input.allowance) {
    return { ok: false, refusal: 'ALLOWANCE_EXHAUSTED' };
  }
  return {
    ok: true,
    attemptNo: input.attemptsUsed + 1,
    allowanceRemaining: input.allowance - input.attemptsUsed - 1,
  };
}

export interface LmsDeadlineInput {
  serverStartedAt: Date;
  durationSeconds: number;
  accommodationExtraSeconds: number;
  windowClosesAt: Date;
  /** From the approved timing policy: whether the window end caps the attempt deadline. */
  capAtWindowClose: boolean;
}

/**
 * Base deadline: server start + approved duration + approved accommodation, capped at the window
 * end when the policy says so (Edge Cases). Never derived from a client clock.
 */
export function computeBaseDeadline(input: LmsDeadlineInput): Date {
  const raw =
    input.serverStartedAt.getTime() +
    (input.durationSeconds + input.accommodationExtraSeconds) * 1000;
  const capped = input.capAtWindowClose
    ? Math.min(raw, input.windowClosesAt.getTime())
    : raw;
  return new Date(capped);
}

/** The deadline moves only by explicit extension records (no pause, no automatic extension). */
export function applyExtensions(
  baseDeadline: Date,
  extensionSeconds: number[],
): Date {
  const total = extensionSeconds.reduce((sum, s) => sum + s, 0);
  return new Date(baseDeadline.getTime() + total * 1000);
}

export function remainingMs(deadline: Date, serverNow: Date): number {
  return Math.max(0, deadline.getTime() - serverNow.getTime());
}

export type LmsAnswerSaveDecision =
  | { kind: 'accept' }
  | { kind: 'replay' }
  | { kind: 'gap'; expectedSequence: number }
  | { kind: 'expired' }
  | { kind: 'final' };

/**
 * O-70-2 (decided): no post-deadline save is authorised and none changes the final status.
 * Sequence must be exactly last + 1; an older or equal sequence is a replay of an acknowledged
 * save (the store resolves its exact outcome); a higher one is a gap the client must fill.
 */
export function decideAnswerSave(input: {
  status: string;
  serverNow: Date;
  deadline: Date;
  lastSequence: number;
  sequence: number;
}): LmsAnswerSaveDecision {
  if (input.sequence <= input.lastSequence) return { kind: 'replay' };
  if (isFinalAttemptStatus(input.status)) return { kind: 'final' };
  if (input.serverNow.getTime() >= input.deadline.getTime())
    return { kind: 'expired' };
  if (input.sequence !== input.lastSequence + 1) {
    return { kind: 'gap', expectedSequence: input.lastSequence + 1 };
  }
  return { kind: 'accept' };
}

export type LmsSubmitDecision =
  | { kind: 'existing'; status: LmsAttemptStatus }
  | {
      kind: 'finalize';
      status: 'submitted' | 'auto_submitted' | 'expired';
      finalAt: Date;
    };

/**
 * One final status by server ordering. Before the deadline a submit finalizes as `submitted` at
 * server now. At or after the deadline the attempt is finalized at the deadline itself: as
 * `auto_submitted` when durable answers exist, otherwise `expired` (Failure Modes: final status by
 * server deadline). A replay of a final attempt returns the existing outcome.
 */
export function decideSubmit(input: {
  status: LmsAttemptStatus;
  serverNow: Date;
  deadline: Date;
  acknowledgedAnswers: number;
}): LmsSubmitDecision {
  if (isFinalAttemptStatus(input.status)) {
    return { kind: 'existing', status: input.status };
  }
  if (input.serverNow.getTime() < input.deadline.getTime()) {
    return { kind: 'finalize', status: 'submitted', finalAt: input.serverNow };
  }
  return {
    kind: 'finalize',
    status: input.acknowledgedAnswers > 0 ? 'auto_submitted' : 'expired',
    finalAt: input.deadline,
  };
}

/** Bounded monotonic evidence (Data Model: lms_attempt_timing samples are bounded). */
export const LMS_MONOTONIC_SAMPLE_LIMIT = 32;

export interface LmsMonotonicSample {
  serverAt: string;
  clientElapsedMs: number;
}

export function appendMonotonicSample(
  samples: LmsMonotonicSample[],
  sample: LmsMonotonicSample,
): LmsMonotonicSample[] {
  const next = [...samples, sample];
  return next.length > LMS_MONOTONIC_SAMPLE_LIMIT
    ? next.slice(next.length - LMS_MONOTONIC_SAMPLE_LIMIT)
    : next;
}

/**
 * Result visibility (SC-005): this journey never carries scores, explanations or keys. Result
 * publication is a separate operation owned by the grade/result features; until it opens, the
 * attempt view exposes only identity, timing and lifecycle state.
 */
export function resultsVisible(resultsPolicyOpen: boolean): boolean {
  return resultsPolicyOpen === true;
}

// ---------------------------------------------------------------------------------------------
// School-local window boundaries (Edge Cases: DST/timezone; Risks: refuse ambiguous windows)
// ---------------------------------------------------------------------------------------------

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function wallClockAsUtcMs(instantMs: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(instantMs));
  const get = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
  );
}

/**
 * Convert a school-local wall time (`YYYY-MM-DDTHH:mm`) in an IANA timezone to its canonical
 * instant. Returns null for a malformed value, an unknown timezone, a wall time skipped by a
 * daylight-saving jump, or one that occurs twice (fall back): publication refuses all of these
 * as an ambiguous window rather than picking one.
 */
export function localToInstant(local: string, timezone: string): Date | null {
  const m = LOCAL_DATETIME.exec(local);
  if (!m) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(asUtc) || new Date(asUtc).getUTCDate() !== +m[3])
    return null;
  try {
    const instants = new Set<number>();
    for (const probe of [asUtc - 86_400_000, asUtc, asUtc + 86_400_000]) {
      const offset = wallClockAsUtcMs(probe, timezone) - probe;
      const candidate = asUtc - offset;
      if (wallClockAsUtcMs(candidate, timezone) === asUtc)
        instants.add(candidate);
    }
    return instants.size === 1 ? new Date([...instants][0]) : null;
  } catch {
    return null;
  }
}
