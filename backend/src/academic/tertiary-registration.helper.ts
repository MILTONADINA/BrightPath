/*
 * BPB-TERTIARY-REGISTRATION pure policy helpers (features/feature-88-tertiary-registration.md).
 * No I/O: every function is a deterministic evaluation over the inputs it is given.
 * Persistence, tenant/school scoping and HTTP surfaces are composed around these helpers.
 */

// ---------------------------------------------------------------------------
// FR-001 / US-88.1: registration coverage classification (control only).
// ---------------------------------------------------------------------------

export const REGISTRATION_COVERAGE_FAMILIES = [
  'registration',
  'timetable',
  'attendance',
  'progression',
  'examination',
] as const;

export type RegistrationCoverageFamily =
  (typeof REGISTRATION_COVERAGE_FAMILIES)[number];

export interface RegistrationCoverageProposal {
  /** Families whose own approval has been granted, one by one. */
  approved: RegistrationCoverageFamily[];
  /** Independent mapping present on the proposal for each family. */
  mappings: Partial<Record<RegistrationCoverageFamily, boolean>>;
  /** Coverage the proposal asks to claim for each family. */
  claims: RegistrationCoverageFamily[];
}

export type RegistrationCoverageOutcome =
  'covered' | 'refused_mapping_missing' | 'not_claimed';

export interface RegistrationCoverageResult {
  registrationApproved: boolean;
  /** Families that are activated: explicit approval only, never implied. */
  activatedFamilies: RegistrationCoverageFamily[];
  coverage: Record<RegistrationCoverageFamily, RegistrationCoverageOutcome>;
  /** This classification control emits no registration/timetable/attendance/progression/examination effect. */
  effects: readonly [];
}

export function classifyRegistrationCoverage(
  proposal: RegistrationCoverageProposal,
): RegistrationCoverageResult {
  const approved = new Set(proposal.approved);
  const claimed = new Set(proposal.claims);
  const coverage = {} as Record<
    RegistrationCoverageFamily,
    RegistrationCoverageOutcome
  >;
  for (const family of REGISTRATION_COVERAGE_FAMILIES) {
    if (!claimed.has(family)) {
      coverage[family] = 'not_claimed';
    } else if (proposal.mappings[family] === true) {
      coverage[family] = 'covered';
    } else {
      coverage[family] = 'refused_mapping_missing';
    }
  }
  return {
    registrationApproved: approved.has('registration'),
    activatedFamilies: REGISTRATION_COVERAGE_FAMILIES.filter((f) =>
      approved.has(f),
    ),
    coverage,
    effects: [],
  };
}

// ---------------------------------------------------------------------------
// FR-010 .. FR-014 / US-88.6: add, correct, drop, swap and withdraw are
// distinct idempotent versioned transitions over one membership ledger.
// ---------------------------------------------------------------------------

export type RegistrationTransitionKind =
  'add' | 'correct' | 'drop' | 'swap' | 'withdraw';

export type RegistrationSeatStatus = 'enrolled' | 'dropped' | 'withdrawn';

export interface RegistrationSeat {
  offeringId: string;
  status: RegistrationSeatStatus;
  /** Graded enrolments are never erased; withdrawal keeps them as history. */
  graded: boolean;
}

export interface RegistrationMembership {
  learnerId: string;
  version: number;
  seats: RegistrationSeat[];
  /** Append-only history of applied transitions. */
  history: AppliedRegistrationTransition[];
}

export interface RegistrationTransitionRequest {
  kind: RegistrationTransitionKind;
  intentId: string;
  actorId: string;
  /** Authority for this transition kind, checked by the caller against the principal. */
  authorised: boolean;
  /** Membership version the client based its request on. */
  baseVersion: number;
  windowOpen: boolean;
  /** Offering the transition acts on (add/drop/correct/withdraw) or the one given up (swap). */
  offeringId: string;
  /** Swap target offering. */
  targetOfferingId?: string;
  /** Capacity snapshot the caller read; a mismatch with the live version is a concurrent change. */
  capacityVersion: number;
  liveCapacityVersion: number;
  seatsRemaining: Record<string, number>;
}

export type RegistrationTransitionRefusal =
  | 'wrong_authority'
  | 'stale_base'
  | 'window_closed'
  | 'capacity_changed'
  | 'capacity_full'
  | 'already_enrolled'
  | 'seat_not_held'
  | 'invalid_target';

export interface AppliedRegistrationTransition {
  transitionId: string;
  kind: RegistrationTransitionKind;
  intentId: string;
  fromVersion: number;
  toVersion: number;
}

export type RegistrationTransitionOutcome =
  | {
      status: 'applied';
      transitionId: string;
      membership: RegistrationMembership;
    }
  | {
      status: 'replayed';
      transitionId: string;
      membership: RegistrationMembership;
    }
  | { status: 'refused'; reason: RegistrationTransitionRefusal };

/** Transition identity is a pure function of the intent, so retries return the same id. */
function registrationTransitionId(
  learnerId: string,
  kind: RegistrationTransitionKind,
  intentId: string,
): string {
  return `rtx:${learnerId}:${kind}:${intentId}`;
}

function refuseIf(
  condition: boolean,
  reason: RegistrationTransitionRefusal,
): RegistrationTransitionRefusal | null {
  return condition ? reason : null;
}

function firstRefusal(
  req: RegistrationTransitionRequest,
  membership: RegistrationMembership,
  held: RegistrationSeat | undefined,
): RegistrationTransitionRefusal | null {
  const seatsFor = (id: string) => req.seatsRemaining[id] ?? 0;
  const checks: Array<RegistrationTransitionRefusal | null> = [
    refuseIf(!req.authorised, 'wrong_authority'),
    refuseIf(req.baseVersion !== membership.version, 'stale_base'),
    refuseIf(!req.windowOpen, 'window_closed'),
    refuseIf(
      req.capacityVersion !== req.liveCapacityVersion,
      'capacity_changed',
    ),
  ];
  for (const check of checks) {
    if (check) return check;
  }
  if (req.kind === 'add') {
    return (
      refuseIf(held?.status === 'enrolled', 'already_enrolled') ??
      refuseIf(seatsFor(req.offeringId) <= 0, 'capacity_full')
    );
  }
  if (req.kind === 'swap' || req.kind === 'correct') {
    // Both replace the held seat with a target seat in one evaluation.
    if (!req.targetOfferingId || req.targetOfferingId === req.offeringId) {
      return 'invalid_target';
    }
    return (
      refuseIf(held?.status !== 'enrolled', 'seat_not_held') ??
      refuseIf(seatsFor(req.targetOfferingId) <= 0, 'capacity_full')
    );
  }
  // drop and withdraw act on a held seat only.
  return refuseIf(held?.status !== 'enrolled', 'seat_not_held');
}

export function applyRegistrationTransition(
  membership: RegistrationMembership,
  req: RegistrationTransitionRequest,
): RegistrationTransitionOutcome {
  const transitionId = registrationTransitionId(
    membership.learnerId,
    req.kind,
    req.intentId,
  );
  const replay = membership.history.find(
    (h) => h.transitionId === transitionId,
  );
  if (replay) {
    return { status: 'replayed', transitionId, membership };
  }
  // Latest record for the offering: a re-added seat follows its earlier dropped history.
  const held = [...membership.seats]
    .reverse()
    .find((s) => s.offeringId === req.offeringId);
  const refusal = firstRefusal(req, membership, held);
  if (refusal) {
    return { status: 'refused', reason: refusal };
  }
  const seats = membership.seats.map((s) => ({ ...s }));
  const setStatus = (offeringId: string, status: RegistrationSeatStatus) => {
    const seat = seats.find((s) => s.offeringId === offeringId);
    if (seat) seat.status = status;
  };
  if (req.kind === 'add') {
    seats.push({
      offeringId: req.offeringId,
      status: 'enrolled',
      graded: false,
    });
  } else if (req.kind === 'drop') {
    setStatus(req.offeringId, 'dropped');
  } else if (req.kind === 'withdraw') {
    // Withdrawal keeps the row (history); a graded enrolment is never erased.
    setStatus(req.offeringId, 'withdrawn');
  } else if (req.kind === 'swap' || req.kind === 'correct') {
    // Both changes happen in one evaluation: no state with both or neither seat.
    // The prior seat stays in the ledger as 'dropped' (history preserved).
    setStatus(req.offeringId, 'dropped');
    seats.push({
      offeringId: req.targetOfferingId as string,
      status: 'enrolled',
      graded: false,
    });
  }
  const applied: AppliedRegistrationTransition = {
    transitionId,
    kind: req.kind,
    intentId: req.intentId,
    fromVersion: membership.version,
    toVersion: membership.version + 1,
  };
  return {
    status: 'applied',
    transitionId,
    membership: {
      learnerId: membership.learnerId,
      version: membership.version + 1,
      seats,
      history: [...membership.history, applied],
    },
  };
}

// ---------------------------------------------------------------------------
// FR-002 / US-88.2: effective-dated academic period versions. The model is
// selected explicitly (no default, no inference from labels or institution type).
// ---------------------------------------------------------------------------

export const ACADEMIC_PERIOD_MODELS = [
  'semester',
  'trimester',
  'block',
  'other',
] as const;
export type AcademicPeriodModel = (typeof ACADEMIC_PERIOD_MODELS)[number];

export interface AcademicPeriodVersionInput {
  periodId: string;
  model: AcademicPeriodModel | undefined;
  /** IANA timezone of the school; intervals are interpreted in it. */
  timezone: string | undefined;
  /** Calendar dates, YYYY-MM-DD. Labels such as "Semester 1" are never parsed for dates. */
  startDate: string | undefined;
  endDate: string | undefined;
  registrationStart: string | undefined;
  registrationEnd: string | undefined;
  addDropEnd: string | undefined;
  midBreakStart?: string;
  midBreakEnd?: string;
  examStart: string | undefined;
  examEnd: string | undefined;
  resultPublicationDate: string | undefined;
  /** First day this version applies (effective date). */
  effectiveFrom: string | undefined;
}

export type AcademicPeriodRefusal =
  | 'model_not_selected'
  | 'timezone_invalid'
  | 'date_missing'
  | 'date_invalid'
  | 'interval_order_invalid'
  | 'break_outside_term';

export interface AcademicPeriodVersion extends AcademicPeriodVersionInput {
  model: AcademicPeriodModel;
  timezone: string;
  effectiveFrom: string;
  version: number;
}

export type AcademicPeriodResult =
  | { ok: true; version: AcademicPeriodVersion }
  | { ok: false; reason: AcademicPeriodRefusal };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value: string | undefined): value is string {
  if (!value || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
}

function isValidTimezone(value: string | undefined): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Validates one period version. Returns the refusal reason instead of inferring anything. */
function validateAcademicPeriodVersion(
  input: AcademicPeriodVersionInput,
  version: number,
): AcademicPeriodResult {
  if (!input.model || !ACADEMIC_PERIOD_MODELS.includes(input.model)) {
    return { ok: false, reason: 'model_not_selected' };
  }
  if (!isValidTimezone(input.timezone)) {
    return { ok: false, reason: 'timezone_invalid' };
  }
  const required = [
    input.startDate,
    input.endDate,
    input.registrationStart,
    input.registrationEnd,
    input.addDropEnd,
    input.examStart,
    input.examEnd,
    input.resultPublicationDate,
    input.effectiveFrom,
  ];
  if (required.some((d) => d === undefined || d === '')) {
    return { ok: false, reason: 'date_missing' };
  }
  const dates = required as string[];
  if (!dates.every((d) => isIsoDate(d))) {
    return { ok: false, reason: 'date_invalid' };
  }
  const ordered: Array<string | undefined> = [
    input.registrationStart,
    input.registrationEnd,
    input.startDate,
    input.addDropEnd,
    input.endDate,
    input.examStart,
    input.examEnd,
    input.resultPublicationDate,
  ];
  for (let i = 1; i < ordered.length; i++) {
    if ((ordered[i - 1] as string) > (ordered[i] as string)) {
      return { ok: false, reason: 'interval_order_invalid' };
    }
  }
  const hasBreak =
    input.midBreakStart !== undefined || input.midBreakEnd !== undefined;
  if (hasBreak) {
    if (!isIsoDate(input.midBreakStart) || !isIsoDate(input.midBreakEnd)) {
      return { ok: false, reason: 'date_invalid' };
    }
    if (
      input.midBreakStart > input.midBreakEnd ||
      input.midBreakStart < (input.startDate as string) ||
      input.midBreakEnd > (input.endDate as string)
    ) {
      return { ok: false, reason: 'break_outside_term' };
    }
  }
  return {
    ok: true,
    version: {
      ...input,
      model: input.model,
      timezone: input.timezone,
      // Presence and ISO shape were checked above.
      effectiveFrom: input.effectiveFrom as string,
      version,
    },
  };
}

/**
 * Appends a new version. Prior versions are never overwritten or removed; a
 * version must be the next number and take effect strictly after the last one.
 */
export function appendAcademicPeriodVersion(
  history: AcademicPeriodVersion[],
  input: AcademicPeriodVersionInput,
): AcademicPeriodResult & { history: AcademicPeriodVersion[] } {
  const last = history[history.length - 1];
  const result = validateAcademicPeriodVersion(input, (last?.version ?? 0) + 1);
  if (!result.ok) {
    return { ...result, history };
  }
  if (last && (input.effectiveFrom as string) <= last.effectiveFrom) {
    return { ok: false, reason: 'interval_order_invalid', history };
  }
  return { ...result, history: [...history, result.version] };
}

/** The version that governs a given calendar date. Past dates keep the model they had. */
export function periodVersionEffectiveOn(
  history: AcademicPeriodVersion[],
  date: string,
): AcademicPeriodVersion | undefined {
  return [...history].reverse().find((v) => v.effectiveFrom <= date);
}

/** Publishing a calendar date never publishes results; result approval is a separate operation. */
export function publishCalendarDate(): {
  calendarPublished: true;
  resultsPublished: false;
} {
  return { calendarPublished: true, resultsPublished: false };
}

// ---------------------------------------------------------------------------
// FR-004 / FR-005 / FR-008 / US-88.3, US-88.5: one consistent snapshot, one
// predicate per refusal, version-checked commit and all-or-none intents.
// ---------------------------------------------------------------------------

export type RegistrationPredicate =
  | 'authority'
  | 'membership'
  | 'window'
  | 'prerequisite'
  | 'corequisite'
  | 'repeat'
  | 'load'
  | 'accommodation'
  | 'timetable_collision';

export interface RegistrationLoadRule {
  /** Load kind named by the policy fixture (credit, contact, practical, placement, ...). */
  kind: string;
  /** Configured bound. Undefined means not decided yet (LB-07): refuses, never defaults. */
  limit: number | undefined;
  /** Load this intent adds to the learner, of the same kind. */
  requested: number;
  /** Load the learner already holds, of the same kind. */
  current: number;
}

export interface RegistrationSnapshot {
  /** Versions read once; commit re-reads these to detect change. */
  versions: {
    catalogue: number;
    achievement: number;
    timetable: number;
    membership: number;
  };
  authorityOk: boolean;
  membershipOk: boolean;
  windowOpen: boolean;
  prerequisitesMet: boolean;
  corequisitesMet: boolean;
  repeatAllowed: boolean;
  loads: RegistrationLoadRule[];
  accommodation: { required: boolean; valid: boolean };
  timetableCollision: { present: boolean; authorised: boolean };
}

/** Returns every failing predicate, so each refusal is reported before any reservation. */
export function evaluateRegistrationPredicates(
  snap: RegistrationSnapshot,
): RegistrationPredicate[] {
  const failing: RegistrationPredicate[] = [];
  if (!snap.authorityOk) failing.push('authority');
  if (!snap.membershipOk) failing.push('membership');
  if (!snap.windowOpen) failing.push('window');
  if (!snap.prerequisitesMet) failing.push('prerequisite');
  if (!snap.corequisitesMet) failing.push('corequisite');
  if (!snap.repeatAllowed) failing.push('repeat');
  const loadFails = snap.loads.some(
    (l) => l.limit === undefined || l.current + l.requested > l.limit,
  );
  if (loadFails) failing.push('load');
  if (snap.accommodation.required && !snap.accommodation.valid) {
    failing.push('accommodation');
  }
  if (snap.timetableCollision.present && !snap.timetableCollision.authorised) {
    failing.push('timetable_collision');
  }
  return failing;
}

export type RegistrationCommitRefusal =
  RegistrationPredicate | 'version_changed' | 'capacity_full';

/**
 * Commit one registration against the snapshot read at validation. Any version
 * change since validation or a last-seat loss refuses; nothing is combined with newer state.
 */
export function commitRegistrationAgainstSnapshot(input: {
  snapshot: RegistrationSnapshot;
  liveVersions: RegistrationSnapshot['versions'];
  seatsRemaining: number;
}):
  | { status: 'committed' }
  | { status: 'refused'; reason: RegistrationCommitRefusal } {
  const failing = evaluateRegistrationPredicates(input.snapshot);
  if (failing.length > 0) {
    return { status: 'refused', reason: failing[0] };
  }
  const s = input.snapshot.versions;
  const l = input.liveVersions;
  if (
    s.catalogue !== l.catalogue ||
    s.achievement !== l.achievement ||
    s.timetable !== l.timetable ||
    s.membership !== l.membership
  ) {
    return { status: 'refused', reason: 'version_changed' };
  }
  if (input.seatsRemaining <= 0) {
    return { status: 'refused', reason: 'capacity_full' };
  }
  return { status: 'committed' };
}

export interface AllOrNoneCourse {
  offeringId: string;
  seatsRemaining: number;
  /** Fee obligation identity required by approved policy, if any; never a paid status. */
  feeObligationId?: string;
}

export type AllOrNoneOutcome =
  | {
      status: 'committed';
      intentId: string;
      reservations: string[];
      obligations: string[];
    }
  | {
      status: 'not_committed';
      intentId: string;
      diagnostics: Array<{
        offeringId: string;
        reason: 'capacity_full' | 'committed_nothing';
      }>;
      reservations: [];
      obligations: [];
    }
  | {
      status: 'replayed';
      intentId: string;
      reservations: string[];
      obligations: string[];
    };

/**
 * All-or-none: any full course returns a capacity diagnostic for it and commits zero
 * reservations and zero obligations. Lost-response replay with the same intent returns
 * the same committed set, not a second allocation.
 */
export function commitAllOrNone(
  intentId: string,
  courses: AllOrNoneCourse[],
  previouslyCommitted: Map<
    string,
    { reservations: string[]; obligations: string[] }
  >,
): AllOrNoneOutcome {
  const prior = previouslyCommitted.get(intentId);
  if (prior) {
    return { status: 'replayed', intentId, ...prior };
  }
  const full = courses.filter((c) => c.seatsRemaining <= 0);
  if (full.length > 0) {
    return {
      status: 'not_committed',
      intentId,
      diagnostics: courses.map((c) =>
        c.seatsRemaining <= 0
          ? { offeringId: c.offeringId, reason: 'capacity_full' as const }
          : { offeringId: c.offeringId, reason: 'committed_nothing' as const },
      ),
      reservations: [],
      obligations: [],
    };
  }
  return {
    status: 'committed',
    intentId,
    reservations: courses.map((c) => `res:${intentId}:${c.offeringId}`),
    obligations: courses
      .filter((c) => c.feeObligationId !== undefined)
      .map((c) => c.feeObligationId as string),
  };
}

// ---------------------------------------------------------------------------
// FR-015 / US-88.7: bounded waitlist offers. A released seat yields at most one
// time-bound offer; no automatic enrolment happens here.
// ---------------------------------------------------------------------------

export interface WaitlistPosition {
  learnerId: string;
  rank: number;
  eligible: boolean;
}

export interface WaitlistOffer {
  releaseId: string;
  offeringId: string;
  learnerId: string;
  status: 'offered' | 'notification_pending';
  expiresAt: string;
}

/**
 * At most one offer per release. A duplicate worker sees the existing offer and no
 * second one is created. Eligibility decides the offeree; notification failure leaves
 * the offer pending with the remaining positions untouched.
 */
export function offerReleasedSeat(input: {
  releaseId: string;
  offeringId: string;
  positions: WaitlistPosition[];
  existingOffers: WaitlistOffer[];
  expiresAt: string;
  notificationOk: boolean;
}): { offer?: WaitlistOffer; replayed: boolean; remainingLearners: string[] } {
  const existing = input.existingOffers.find(
    (o) => o.releaseId === input.releaseId,
  );
  if (existing) {
    return {
      offer: existing,
      replayed: true,
      remainingLearners: input.positions.map((p) => p.learnerId),
    };
  }
  const ordered = [...input.positions].sort((a, b) => a.rank - b.rank);
  const next = ordered.find((p) => p.eligible);
  if (!next) {
    return {
      replayed: false,
      remainingLearners: ordered.map((p) => p.learnerId),
    };
  }
  const offer: WaitlistOffer = {
    releaseId: input.releaseId,
    offeringId: input.offeringId,
    learnerId: next.learnerId,
    status: input.notificationOk ? 'offered' : 'notification_pending',
    expiresAt: input.expiresAt,
  };
  return {
    offer,
    replayed: false,
    remainingLearners: ordered
      .filter((p) => p.learnerId !== next.learnerId)
      .map((p) => p.learnerId),
  };
}

// ---------------------------------------------------------------------------
// FR-016 / US-88.8: offering publication, capacity bounds and lecturer checks.
// ---------------------------------------------------------------------------

export type OfferingPublishRefusal =
  | 'publish_authority_missing'
  | 'catalogue_version_stale'
  | 'programme_version_stale'
  | 'period_version_stale'
  | 'lecturer_not_qualified'
  | 'lecturer_assignment_stale'
  | 'lecturer_workload_exceeded'
  | 'override_exceeds_safety'
  | 'provider_not_admitted';

export interface OfferingPublishInput {
  /** Offering-create authority from the profile; a department title is not authority. */
  hasOfferingCreateAuthority: boolean;
  catalogueCurrent: boolean;
  programmeCurrent: boolean;
  periodCurrent: boolean;
  providerAdmitted: boolean;
  lecturers: Array<{
    id: string;
    qualified: boolean;
    assignmentCurrent: boolean;
    workloadOk: boolean;
  }>;
  capacity: {
    physical: number;
    instructional: number;
    safety: number;
    /** Override applied on top of instructional capacity, if authorised. */
    override?: number;
  };
}

export type OfferingPublishResult =
  | { status: 'published'; effectiveCapacity: number }
  | { status: 'refused'; reason: OfferingPublishRefusal };

export function publishOffering(
  input: OfferingPublishInput,
): OfferingPublishResult {
  if (!input.hasOfferingCreateAuthority)
    return { status: 'refused', reason: 'publish_authority_missing' };
  if (!input.catalogueCurrent)
    return { status: 'refused', reason: 'catalogue_version_stale' };
  if (!input.programmeCurrent)
    return { status: 'refused', reason: 'programme_version_stale' };
  if (!input.periodCurrent)
    return { status: 'refused', reason: 'period_version_stale' };
  if (!input.providerAdmitted)
    return { status: 'refused', reason: 'provider_not_admitted' };
  for (const l of input.lecturers) {
    if (!l.qualified)
      return { status: 'refused', reason: 'lecturer_not_qualified' };
    if (!l.assignmentCurrent)
      return { status: 'refused', reason: 'lecturer_assignment_stale' };
    if (!l.workloadOk)
      return { status: 'refused', reason: 'lecturer_workload_exceeded' };
  }
  const { physical, instructional, safety, override } = input.capacity;
  const effective = Math.min(physical, safety, instructional + (override ?? 0));
  if (
    override !== undefined &&
    instructional + override > Math.min(physical, safety)
  ) {
    return { status: 'refused', reason: 'override_exceeds_safety' };
  }
  return { status: 'published', effectiveCapacity: effective };
}

// ---------------------------------------------------------------------------
// FR-017 / US-88.8: workload projection from active assignments with rule versions.
// Amounts are integer hundredths to avoid float drift.
// ---------------------------------------------------------------------------

export interface WorkloadAssignment {
  schoolId: string;
  courseId: string;
  creditHundredths: number;
  contactHundredths: number;
  endedAt?: string;
}

export interface WorkloadRule {
  version: number;
  /** Undefined = not decided; refuses instead of defaulting. */
  maxCourses: number | undefined;
  maxCreditHundredths: number | undefined;
}

export interface WorkloadProjection {
  ruleVersion: number;
  courseCount: number;
  teachingCreditHundredths: number;
  contactHundredths: number;
}

/** Only active assignments in the viewer's school are projected; others see nothing. */
export function projectWorkload(
  assignments: WorkloadAssignment[],
  viewer: { schoolId: string; authorised: boolean },
  rule: WorkloadRule,
): WorkloadProjection | null {
  if (!viewer.authorised) return null;
  const active = assignments.filter(
    (a) => a.schoolId === viewer.schoolId && a.endedAt === undefined,
  );
  return {
    ruleVersion: rule.version,
    courseCount: active.length,
    teachingCreditHundredths: active.reduce(
      (s, a) => s + a.creditHundredths,
      0,
    ),
    contactHundredths: active.reduce((s, a) => s + a.contactHundredths, 0),
  };
}

/** Racing assignments: each adds only if the projection stays within the effective rule. */
export function assignWithinWorkload(
  current: WorkloadAssignment[],
  next: WorkloadAssignment,
  rule: WorkloadRule,
  override?: { ruleVersion: number; authorised: boolean },
):
  | { status: 'assigned'; assignments: WorkloadAssignment[] }
  | { status: 'refused'; reason: 'rule_unconfigured' | 'workload_limit' } {
  if (rule.maxCourses === undefined || rule.maxCreditHundredths === undefined) {
    return { status: 'refused', reason: 'rule_unconfigured' };
  }
  const active = current.filter((a) => a.endedAt === undefined);
  const count = active.length + 1;
  const credits =
    active.reduce((s, a) => s + a.creditHundredths, 0) + next.creditHundredths;
  const overCourses = count > rule.maxCourses;
  const overCredits = credits > rule.maxCreditHundredths;
  const overridden =
    override?.authorised === true && override.ruleVersion === rule.version;
  if ((overCourses || overCredits) && !overridden) {
    return { status: 'refused', reason: 'workload_limit' };
  }
  return { status: 'assigned', assignments: [...current, next] };
}

// ---------------------------------------------------------------------------
// FR-018 / US-88.8 (BP-BLUEPRINT-0512-001): section allocation under explicit policy.
// ---------------------------------------------------------------------------

export type SectionPlacementMode = 'learner_choice' | 'administrator_placement';

export type SectionAllocationRefusal =
  | 'learner_choice_denied'
  | 'wrong_authority'
  | 'policy_changed'
  | 'section_full'
  | 'section_not_found';

export interface SectionAllocation {
  learnerId: string;
  courseId: string;
  sectionId: string;
  intentId: string;
}

export function allocateSection(input: {
  policyMode: SectionPlacementMode;
  policyVersion: number;
  requestPolicyVersion: number;
  actor: 'learner' | 'allocator';
  learnerId: string;
  courseId: string;
  sectionId: string;
  intentId: string;
  sections: Array<{ id: string; courseId: string; seatsRemaining: number }>;
  allocations: SectionAllocation[];
}):
  | { status: 'allocated'; allocation: SectionAllocation }
  | { status: 'replayed'; allocation: SectionAllocation }
  | { status: 'refused'; reason: SectionAllocationRefusal } {
  const sameIntent = input.allocations.find(
    (a) => a.intentId === input.intentId,
  );
  if (sameIntent) return { status: 'replayed', allocation: sameIntent };
  if (input.requestPolicyVersion !== input.policyVersion) {
    return { status: 'refused', reason: 'policy_changed' };
  }
  const isLearnerChoice = input.policyMode === 'learner_choice';
  if (input.actor === 'learner' && !isLearnerChoice) {
    return { status: 'refused', reason: 'learner_choice_denied' };
  }
  // Exact once: a second, different intent cannot allocate the same learner and course again.
  const already = input.allocations.find(
    (a) => a.learnerId === input.learnerId && a.courseId === input.courseId,
  );
  if (already) return { status: 'replayed', allocation: already };
  if (input.actor === 'allocator' && isLearnerChoice) {
    return { status: 'refused', reason: 'wrong_authority' };
  }
  const section = input.sections.find(
    (s) => s.id === input.sectionId && s.courseId === input.courseId,
  );
  if (!section) return { status: 'refused', reason: 'section_not_found' };
  if (section.seatsRemaining <= 0)
    return { status: 'refused', reason: 'section_full' };
  const allocation: SectionAllocation = {
    learnerId: input.learnerId,
    courseId: input.courseId,
    sectionId: input.sectionId,
    intentId: input.intentId,
  };
  return { status: 'allocated', allocation };
}

// ---------------------------------------------------------------------------
// FR-019 / FR-020 / FR-021 / US-88.9: immutable draft versions, cycle refusal,
// and atomic closure publication.
// ---------------------------------------------------------------------------

export interface CourseDraftInput {
  courseCode: string;
  namespace: string;
  leafId: string;
  /** Prerequisite and co-requisite references (course codes in the same namespace). */
  prerequisites: string[];
  corequisites: string[];
  equivalencies: string[];
  loadUnits: Record<string, number>;
}

export interface CourseDraftContext {
  leafId: string;
  /** Known course codes in the namespace with their leaf. */
  known: Map<string, { leafId: string }>;
  /** Existing prerequisite graph (course code -> prerequisites). */
  prerequisiteGraph: Map<string, string[]>;
  /** Identity already present in the namespace. */
  existingCodes: Set<string>;
  baseVersion: number;
  latestVersion: number;
}

export type DraftRefusal =
  | 'cross_leaf_reference'
  | 'unknown_reference'
  | 'duplicate_identity'
  | 'prerequisite_cycle'
  | 'stale_base';

/** True when adding `from -> to` closes a cycle over prerequisite edges only. */
export function prerequisiteCycle(
  graph: Map<string, string[]>,
  from: string,
): boolean {
  const seen = new Set<string>();
  const stack = [...(graph.get(from) ?? [])];
  while (stack.length > 0) {
    const node = stack.pop() as string;
    if (node === from) return true;
    if (seen.has(node)) continue;
    seen.add(node);
    stack.push(...(graph.get(node) ?? []));
  }
  return false;
}

/**
 * Validates one immutable course draft before commit. A valid draft gets
 * version latest+1; the input version history is never mutated. Co-requisites may
 * reference each other, so only prerequisite edges are checked for cycles.
 */
export function validateCourseDraft(
  draft: CourseDraftInput,
  ctx: CourseDraftContext,
):
  | { status: 'valid'; version: number }
  | { status: 'refused'; reason: DraftRefusal } {
  if (ctx.baseVersion !== ctx.latestVersion)
    return { status: 'refused', reason: 'stale_base' };
  if (ctx.existingCodes.has(draft.courseCode)) {
    return { status: 'refused', reason: 'duplicate_identity' };
  }
  const refs = [
    ...draft.prerequisites,
    ...draft.corequisites,
    ...draft.equivalencies,
  ];
  for (const ref of refs) {
    const target = ctx.known.get(ref);
    if (!target) return { status: 'refused', reason: 'unknown_reference' };
    if (target.leafId !== ctx.leafId || draft.leafId !== ctx.leafId) {
      return { status: 'refused', reason: 'cross_leaf_reference' };
    }
  }
  const graph = new Map(ctx.prerequisiteGraph);
  graph.set(draft.courseCode, [...draft.prerequisites]);
  if (prerequisiteCycle(graph, draft.courseCode)) {
    return { status: 'refused', reason: 'prerequisite_cycle' };
  }
  return { status: 'valid', version: ctx.latestVersion + 1 };
}

/** Programme draft: component refs stay in the leaf, rules carry provenance, the interval is ordered. */
export function validateProgrammeDraft(input: {
  leafId: string;
  componentLeafIds: string[];
  ruleProvenance: Array<string | undefined>;
  effectiveFrom: string;
  effectiveTo?: string;
  baseVersion: number;
  latestVersion: number;
}):
  | { status: 'valid'; version: number }
  | {
      status: 'refused';
      reason:
        | 'stale_base'
        | 'cross_leaf_reference'
        | 'rule_provenance_missing'
        | 'invalid_interval';
    } {
  if (input.baseVersion !== input.latestVersion)
    return { status: 'refused', reason: 'stale_base' };
  if (input.componentLeafIds.some((l) => l !== input.leafId)) {
    return { status: 'refused', reason: 'cross_leaf_reference' };
  }
  if (input.ruleProvenance.some((p) => !p)) {
    return { status: 'refused', reason: 'rule_provenance_missing' };
  }
  if (
    input.effectiveTo !== undefined &&
    input.effectiveTo < input.effectiveFrom
  ) {
    return { status: 'refused', reason: 'invalid_interval' };
  }
  return { status: 'valid', version: input.latestVersion + 1 };
}

export interface CatalogueManifestItem {
  kind: 'faculty' | 'department' | 'programme' | 'course' | 'competency';
  id: string;
  leafId: string;
  reviewed: boolean;
  dependsOn: string[];
}

/**
 * Closure publication: every dependency named in the manifest must be present, reviewed
 * and in the same leaf. Any failure refuses the whole manifest; nothing is partially published.
 */
export function publishCatalogueClosure(input: {
  leafId: string;
  items: CatalogueManifestItem[];
  publisherAuthorised: boolean;
  publisherIsDraftEditor: boolean;
  stalePublisherAuthority: boolean;
}):
  | { status: 'published'; itemCount: number }
  | { status: 'refused'; reason: string } {
  if (
    !input.publisherAuthorised ||
    input.publisherIsDraftEditor ||
    input.stalePublisherAuthority
  ) {
    return { status: 'refused', reason: 'publisher_authority' };
  }
  const byId = new Map(input.items.map((i) => [i.id, i]));
  for (const item of input.items) {
    if (!item.reviewed)
      return { status: 'refused', reason: 'unreviewed_component' };
    if (item.leafId !== input.leafId)
      return { status: 'refused', reason: 'wrong_leaf' };
    for (const dep of item.dependsOn) {
      const target = byId.get(dep);
      if (!target) return { status: 'refused', reason: 'missing_dependency' };
      if (!target.reviewed)
        return { status: 'refused', reason: 'unreviewed_component' };
    }
  }
  return { status: 'published', itemCount: input.items.length };
}

// ---------------------------------------------------------------------------
// FR-006 / US-88.4: prerequisite decisions from exact rule and evidence versions.
// ---------------------------------------------------------------------------

export interface AchievementEvidence {
  courseCode: string;
  achievementVersion: number;
  grade: 'published' | 'unpublished';
  passed: boolean;
  transferEquivalency?: { id: string; corrected: boolean };
}

export interface PrerequisiteDecision {
  outcome: 'met' | 'unmet' | 'waived' | 'appeal_required' | 'stale_catalogue';
  ruleVersion: number;
  catalogueVersion: number;
  evidence: Array<{
    courseCode: string;
    achievementVersion: number;
    transferEquivalencyId?: string;
  }>;
}

export function evaluatePrerequisite(input: {
  requiredCourseCode: string;
  ruleVersion: number;
  catalogueVersion: number;
  liveCatalogueVersion: number;
  achievements: AchievementEvidence[];
  waiver?: { ruleVersion: number; approved: boolean };
}): PrerequisiteDecision {
  const base = {
    ruleVersion: input.ruleVersion,
    catalogueVersion: input.catalogueVersion,
  };
  if (input.catalogueVersion !== input.liveCatalogueVersion) {
    return { ...base, outcome: 'stale_catalogue', evidence: [] };
  }
  const matches = input.achievements.filter(
    (a) => a.courseCode === input.requiredCourseCode,
  );
  const evidence = matches.map((a) => ({
    courseCode: a.courseCode,
    achievementVersion: a.achievementVersion,
    transferEquivalencyId: a.transferEquivalency?.id,
  }));
  if (matches.some((a) => a.grade === 'unpublished')) {
    return { ...base, outcome: 'appeal_required', evidence };
  }
  // A transfer equivalency corrected mid-evaluation is not silently re-scored: appeal, with exact evidence.
  if (matches.some((a) => a.transferEquivalency?.corrected === true)) {
    return { ...base, outcome: 'appeal_required', evidence };
  }
  if (matches.some((a) => a.passed)) {
    return { ...base, outcome: 'met', evidence };
  }
  if (
    input.waiver?.approved &&
    input.waiver.ruleVersion === input.ruleVersion
  ) {
    return { ...base, outcome: 'waived', evidence };
  }
  return { ...base, outcome: 'unmet', evidence };
}

// ---------------------------------------------------------------------------
// FR-022 / FR-023 / US-88.10: published offering browse and the advisory server draft.
// Neither reserves capacity, creates a fee or sends a message.
// ---------------------------------------------------------------------------

export interface BrowsableOffering {
  id: string;
  schoolId: string;
  programmeId: string;
  periodId: string;
  published: boolean;
  category: string;
  seatsRemaining: number;
  startsAt: string;
  endsAt: string;
}

export interface BrowseLearner {
  id: string;
  schoolId: string;
  programmeId: string;
  periodId: string;
  membershipActive: boolean;
}

export interface BrowseQuery {
  categories: string[];
  limit: number;
  cursor?: string;
  queryHash: string;
}

export type BrowseRefusal =
  | 'membership_revoked'
  | 'cursor_restart'
  | 'limit_exceeded'
  | 'category_not_selectable';

export type BrowseResult =
  | {
      status: 'ok';
      state: 'rows' | 'empty';
      rows: Array<{
        id: string;
        capacity: 'available' | 'full';
        eligibility: 'advisory';
      }>;
      count: number;
      nextCursor?: string;
    }
  | { status: 'refused'; reason: BrowseRefusal };

/**
 * Only published offerings for the learner's exact school, programme and period are read.
 * Unpublished or other-scope offerings affect neither rows nor counts. A changed query
 * or cursor restarts explicitly.
 */
export function browsePublishedOfferings(input: {
  offerings: BrowsableOffering[];
  learner: BrowseLearner;
  policyCategories: string[];
  query: BrowseQuery;
}): BrowseResult {
  if (!input.learner.membershipActive)
    return { status: 'refused', reason: 'membership_revoked' };
  if (input.query.limit > 100)
    return { status: 'refused', reason: 'limit_exceeded' };
  if (input.query.categories.some((c) => !input.policyCategories.includes(c))) {
    return { status: 'refused', reason: 'category_not_selectable' };
  }
  let offset = 0;
  if (input.query.cursor !== undefined) {
    const [hash, pos] = input.query.cursor.split(':');
    if (hash !== input.query.queryHash || !/^\d+$/.test(pos ?? '')) {
      return { status: 'refused', reason: 'cursor_restart' };
    }
    offset = Number(pos);
  }
  const L = input.learner;
  const visible = input.offerings.filter(
    (o) =>
      o.published &&
      o.schoolId === L.schoolId &&
      o.programmeId === L.programmeId &&
      o.periodId === L.periodId &&
      (input.query.categories.length === 0 ||
        input.query.categories.includes(o.category)),
  );
  const page = visible.slice(offset, offset + input.query.limit);
  const nextOffset = offset + page.length;
  return {
    status: 'ok',
    state: visible.length === 0 ? 'empty' : 'rows',
    rows: page.map((o) => ({
      id: o.id,
      capacity: o.seatsRemaining > 0 ? 'available' : 'full',
      eligibility: 'advisory',
    })),
    count: visible.length,
    nextCursor:
      nextOffset < visible.length
        ? `${input.query.queryHash}:${nextOffset}`
        : undefined,
  };
}

export interface RegistrationDraft {
  learnerId: string;
  schoolId: string;
  programmeId: string;
  periodId: string;
  choiceMode: SectionPlacementMode;
  version: number;
  selections: string[];
}

export type RegistrationDraftRefusal =
  'wrong_learner_or_school' | 'choice_mode_forbidden' | 'stale_draft';

/** Pairs of selected offerings whose published slots overlap; advisory only. */
export function advisoryConflicts(
  selections: Array<{ offeringId: string; startsAt: string; endsAt: string }>,
): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  for (let i = 0; i < selections.length; i++) {
    for (let j = i + 1; j < selections.length; j++) {
      const a = selections[i];
      const b = selections[j];
      if (a.startsAt < b.endsAt && b.startsAt < a.endsAt) {
        conflicts.push([a.offeringId, b.offeringId]);
      }
    }
  }
  return conflicts;
}

export function saveRegistrationDraft(input: {
  /** Authenticated principal's learner and school; the request must match them. */
  principal: { learnerId: string; schoolId: string };
  existing?: RegistrationDraft;
  learnerId: string;
  schoolId: string;
  programmeId: string;
  periodId: string;
  choiceMode: SectionPlacementMode;
  allowedChoiceModes: SectionPlacementMode[];
  baseVersion: number;
  selections: Array<{ offeringId: string; startsAt: string; endsAt: string }>;
}):
  | {
      status: 'saved';
      draft: RegistrationDraft;
      reservesCapacity: false;
      advisoryConflicts: Array<[string, string]>;
    }
  | { status: 'refused'; reason: RegistrationDraftRefusal } {
  const ex = input.existing;
  const principalMismatch =
    input.principal.learnerId !== input.learnerId ||
    input.principal.schoolId !== input.schoolId;
  if (
    principalMismatch ||
    (ex && (ex.learnerId !== input.learnerId || ex.schoolId !== input.schoolId))
  ) {
    return { status: 'refused', reason: 'wrong_learner_or_school' };
  }
  if (!input.allowedChoiceModes.includes(input.choiceMode)) {
    return { status: 'refused', reason: 'choice_mode_forbidden' };
  }
  if (ex && ex.version !== input.baseVersion) {
    return { status: 'refused', reason: 'stale_draft' };
  }
  const conflicts = advisoryConflicts(input.selections);
  const draft: RegistrationDraft = {
    learnerId: input.learnerId,
    schoolId: input.schoolId,
    programmeId: input.programmeId,
    periodId: input.periodId,
    choiceMode: input.choiceMode,
    version: (ex?.version ?? 0) + 1,
    selections: input.selections.map((s) => s.offeringId),
  };
  return {
    status: 'saved',
    draft,
    reservesCapacity: false,
    advisoryConflicts: conflicts,
  };
}
