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
export function registrationTransitionId(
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
