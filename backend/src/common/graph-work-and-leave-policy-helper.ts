import { Prisma } from '@prisma/client';

/**
 * BPA-WORK-AND-LEAVE D2 domain rules (features/feature-43-work-and-leave.md).
 *
 * Pure decisions with no I/O. Every write path in backend/src/staff/work-leave
 * asks one of these before it touches the database, so the rule is provable in
 * isolation (graph-work-and-leave-policy-helper.spec.ts) and identical across
 * operations. Codes returned here are the WORK_LEAVE.* registered codes.
 */

/** FR-004: the five time record kinds never collapse into each other. */
export const TIME_RECORD_KINDS = [
  'SCHEDULED',
  'OBSERVED',
  'APPROVED_TIMESHEET',
  'LEAVE',
  'PAYROLL_INPUT',
] as const;

/** FR-004 / FR-005: observation sources (closed enum, mirrored by a DB CHECK). */
export const OBSERVATION_SOURCES = [
  'MANUAL',
  'QR',
  'CARD',
  'LOCATION',
  'BIOMETRIC',
] as const;
export type ObservationSource = (typeof OBSERVATION_SOURCES)[number];

/** Channels that need a capture capability row in addition to a grant. */
export const HIGH_RISK_CHANNELS: readonly ObservationSource[] = [
  'LOCATION',
  'BIOMETRIC',
];

export type Verdict<C extends string = string> =
  { ok: true } | { ok: false; code: C };

const OK = { ok: true } as const;
const no = <C extends string>(code: C) => ({ ok: false as const, code });

// ---------------------------------------------------------------- FR-001/002

/** FR-001: compare-and-swap on the base version. */
export function checkExpectedVersion(
  currentVersion: number,
  expectedVersion: number,
): Verdict<'WORK_LEAVE.VERSION.STALE'> {
  return currentVersion === expectedVersion
    ? OK
    : no('WORK_LEAVE.VERSION.STALE');
}

/**
 * FR-001: a new effective version must start strictly after the latest one, so
 * effective ranges never overlap and history is never rewritten in place.
 * Dates are school-local `YYYY-MM-DD` calendar days (lexical order = date order).
 */
export function checkEffectiveAfter(
  latestEffectiveFrom: string | null,
  candidateFrom: string,
): Verdict<'WORK_LEAVE.EFFECTIVE.OVERLAP'> {
  if (latestEffectiveFrom === null) return OK;
  return candidateFrom > latestEffectiveFrom
    ? OK
    : no('WORK_LEAVE.EFFECTIVE.OVERLAP');
}

export interface DateRange {
  starts_on: string;
  ends_on: string | null;
}

/** FR-002: overlapping employment relationships for one staff/school are refused. */
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  const aEnd = a.ends_on ?? '9999-12-31';
  const bEnd = b.ends_on ?? '9999-12-31';
  return a.starts_on <= bEnd && b.starts_on <= aEnd;
}

// ---------------------------------------------------------------- FR-004/005

export type DayEvidenceState =
  | 'NOT_SCHEDULED'
  | 'OBSERVED'
  | 'DISPUTED'
  | 'LEAVE'
  | 'TIME_EVIDENCE_UNRESOLVED';

/**
 * FR-004 / SC-002: a scheduled day without an accepted observation is
 * TIME_EVIDENCE_UNRESOLVED. There is deliberately no ABSENT state: missing or
 * failed capture never establishes absence or misconduct.
 */
export function classifyDay(input: {
  scheduled: boolean;
  onLeave: boolean;
  observationStates: readonly string[];
}): DayEvidenceState {
  if (input.onLeave) return 'LEAVE';
  if (input.observationStates.includes('ACCEPTED')) return 'OBSERVED';
  if (input.observationStates.includes('DISPUTED')) return 'DISPUTED';
  return input.scheduled ? 'TIME_EVIDENCE_UNRESOLVED' : 'NOT_SCHEDULED';
}

// ---------------------------------------------------------------- FR-006..009

export interface CaptureSetting {
  enabled: boolean;
  impact_assessment_id: string | null;
  accessible_alternative_id: string | null;
}

/**
 * FR-006..FR-009: MANUAL needs only its grant; QR and CARD need an enabled
 * capability row; LOCATION and BIOMETRIC additionally need both the impact
 * assessment and the accessible alternative ids. No row means off.
 */
export function captureAdmission(
  channel: ObservationSource,
  setting: CaptureSetting | null,
): Verdict<'WORK_LEAVE.CAPTURE.NOT_ADMITTED'> {
  if (channel === 'MANUAL') return OK;
  if (!setting || !setting.enabled)
    return no('WORK_LEAVE.CAPTURE.NOT_ADMITTED');
  if (
    HIGH_RISK_CHANNELS.includes(channel) &&
    (!setting.impact_assessment_id || !setting.accessible_alternative_id)
  ) {
    return no('WORK_LEAVE.CAPTURE.NOT_ADMITTED');
  }
  return OK;
}

export type CaptureTrust =
  'TRUSTED' | 'UNTRUSTED_REPLAY' | 'UNTRUSTED_DEVICE' | 'UNTRUSTED_PERSON';

/** FR-006: a copied/replayed QR, wrong device or wrong person is never trusted. */
export function verifyQrCapture(input: {
  nonceAlreadyUsed: boolean;
  boundDeviceId: string | null;
  presentedDeviceId: string;
  boundStaffId: string | null;
  claimedStaffId: string;
}): CaptureTrust {
  if (input.nonceAlreadyUsed) return 'UNTRUSTED_REPLAY';
  if (!input.boundDeviceId || input.boundDeviceId !== input.presentedDeviceId) {
    return 'UNTRUSTED_DEVICE';
  }
  if (!input.boundStaffId || input.boundStaffId !== input.claimedStaffId) {
    return 'UNTRUSTED_PERSON';
  }
  return 'TRUSTED';
}

/** FR-007: a card event binds only the CURRENT person-to-card assignment. */
export function verifyCardCapture(input: {
  readAlreadyUsed: boolean;
  currentHolderStaffId: string | null;
  claimedStaffId: string;
}): CaptureTrust {
  if (input.readAlreadyUsed) return 'UNTRUSTED_REPLAY';
  if (
    !input.currentHolderStaffId ||
    input.currentHolderStaffId !== input.claimedStaffId
  ) {
    return 'UNTRUSTED_PERSON';
  }
  return 'TRUSTED';
}

// ---------------------------------------------------------------- FR-010

/**
 * FR-010: only a human approver distinct from the subject may approve, on the
 * current version, after explicitly reviewing every disputed or leave-overlap
 * entry. Clock events and schedule totals have no approval path at all.
 */
export function timesheetApprovable(input: {
  approverUserId: string;
  subjectUserId: string;
  currentVersion: number;
  expectedVersion: number;
  needsReviewEntryIds: readonly string[];
  reviewedEntryIds: readonly string[];
}): Verdict<
  | 'WORK_LEAVE.SEPARATION_OF_DUTIES'
  | 'WORK_LEAVE.VERSION.STALE'
  | 'WORK_LEAVE.REVIEW.REQUIRED'
> {
  if (input.approverUserId === input.subjectUserId) {
    return no('WORK_LEAVE.SEPARATION_OF_DUTIES');
  }
  if (input.currentVersion !== input.expectedVersion) {
    return no('WORK_LEAVE.VERSION.STALE');
  }
  const reviewed = new Set(input.reviewedEntryIds);
  return input.needsReviewEntryIds.every((id) => reviewed.has(id))
    ? OK
    : no('WORK_LEAVE.REVIEW.REQUIRED');
}

// ---------------------------------------------------------------- FR-011/012

/** FR-012 / SC-004: the balance is the exact SUM of the append-only ledger. */
export function ledgerBalance(
  entries: readonly { days: Prisma.Decimal | string | number }[],
): Prisma.Decimal {
  return entries.reduce<Prisma.Decimal>(
    (sum, e) => sum.plus(new Prisma.Decimal(e.days)),
    new Prisma.Decimal(0),
  );
}

export type LeaveOutcome = 'APPROVED' | 'PARTLY_APPROVED' | 'REJECTED';

/** FR-011 / FR-012: one decision, by a distinct unconflicted decider, within balance. */
export function leaveDecisionAllowed(input: {
  requesterUserId: string;
  deciderUserId: string;
  conflicted: boolean | null;
  outcome: LeaveOutcome;
  requestedDays: Prisma.Decimal;
  approvedDays: Prisma.Decimal;
  available: Prisma.Decimal;
}): Verdict<
  | 'WORK_LEAVE.SEPARATION_OF_DUTIES'
  | 'WORK_LEAVE.CONFLICT_OF_INTEREST'
  | 'WORK_LEAVE.DECISION.INVALID'
  | 'WORK_LEAVE.BALANCE.INSUFFICIENT'
> {
  if (input.requesterUserId === input.deciderUserId) {
    return no('WORK_LEAVE.SEPARATION_OF_DUTIES');
  }
  // null = the conflict check could not be answered: fail closed.
  if (input.conflicted !== false) return no('WORK_LEAVE.CONFLICT_OF_INTEREST');
  const { outcome, approvedDays, requestedDays } = input;
  if (outcome === 'REJECTED')
    return approvedDays.isZero() ? OK : no('WORK_LEAVE.DECISION.INVALID');
  if (outcome === 'APPROVED' && !approvedDays.equals(requestedDays)) {
    return no('WORK_LEAVE.DECISION.INVALID');
  }
  if (
    outcome === 'PARTLY_APPROVED' &&
    (approvedDays.lte(0) || approvedDays.gte(requestedDays))
  ) {
    return no('WORK_LEAVE.DECISION.INVALID');
  }
  return approvedDays.lte(input.available)
    ? OK
    : no('WORK_LEAVE.BALANCE.INSUFFICIENT');
}

export type LeaveViewer = 'SELF' | 'DECIDER' | 'MANAGER' | 'PAYROLL';

/**
 * FR-012 / SC-005: ordinary managers and payroll receive category and dates
 * only. The free-text reason exists only for the requester and the decider;
 * evidence references are never projected here (read through the audited
 * decider-only evidence operation).
 */
export function projectLeaveRequest<
  T extends {
    id: string;
    staff_id: string;
    category: string;
    start_date: Date | string;
    end_date: Date | string;
    state: string;
    days: Prisma.Decimal | string;
    leave_type_code: string;
    reason?: string | null;
  },
>(row: T, viewer: LeaveViewer) {
  const base = {
    id: row.id,
    staff_id: row.staff_id,
    category: row.category,
    start_date: row.start_date,
    end_date: row.end_date,
    state: row.state,
    days: String(row.days),
  };
  if (viewer === 'MANAGER' || viewer === 'PAYROLL') return base;
  return {
    ...base,
    leave_type_code: row.leave_type_code,
    reason: row.reason ?? null,
  };
}

// ---------------------------------------------------------------- FR-013/014

/** FR-013 / SC-006: effects an assessment can never commit on its own. */
export const FORBIDDEN_ASSESSMENT_EFFECTS = [
  'pay',
  'compensation',
  'promotion',
  'discipline',
  'termination',
  'salary',
] as const;

/** FR-014: wrong subject/purpose, conflict and stale criteria refuse. */
export function assessmentAllowed(input: {
  assessorUserId: string;
  subjectUserId: string;
  conflicted: boolean | null;
  criteriaState: string | null;
  criteriaIsLatest: boolean;
  purpose: string;
  criteriaPurpose: string | null;
}): Verdict<
  | 'WORK_LEAVE.SEPARATION_OF_DUTIES'
  | 'WORK_LEAVE.CONFLICT_OF_INTEREST'
  | 'WORK_LEAVE.CRITERIA.STALE'
  | 'WORK_LEAVE.PURPOSE.MISMATCH'
> {
  if (input.assessorUserId === input.subjectUserId) {
    return no('WORK_LEAVE.SEPARATION_OF_DUTIES');
  }
  if (input.conflicted !== false) return no('WORK_LEAVE.CONFLICT_OF_INTEREST');
  if (input.criteriaState !== 'PUBLISHED' || !input.criteriaIsLatest) {
    return no('WORK_LEAVE.CRITERIA.STALE');
  }
  return input.criteriaPurpose === input.purpose
    ? OK
    : no('WORK_LEAVE.PURPOSE.MISMATCH');
}

/** FR-013: refuse any request body naming a pay/discipline effect. */
export function forbiddenEffectKeys(body: object): string[] {
  return FORBIDDEN_ASSESSMENT_EFFECTS.filter((k) => k in body);
}

// ---------------------------------------------------------------- FR-015

/** FR-015: only an approved, current source enters a frozen cohort once. */
export function payrollAdmission(input: {
  cohortFrozen: boolean | null;
  sourceState: string | null;
  sourceIsCurrentVersion: boolean;
  existingInputId: string | null;
  adjustsId: string | null;
}): Verdict<
  | 'WORK_LEAVE.COHORT.NOT_FROZEN'
  | 'WORK_LEAVE.SOURCE.NOT_APPROVED'
  | 'WORK_LEAVE.VERSION.CONFLICT'
> {
  if (input.cohortFrozen !== true) return no('WORK_LEAVE.COHORT.NOT_FROZEN');
  if (
    input.sourceState !== 'APPROVED' &&
    input.sourceState !== 'PARTLY_APPROVED'
  ) {
    return no('WORK_LEAVE.SOURCE.NOT_APPROVED');
  }
  if (!input.sourceIsCurrentVersion) return no('WORK_LEAVE.VERSION.CONFLICT');
  // A second input for the same cohort/staff/kind is only an attributable
  // adjustment of the existing one, never a silent replacement.
  if (input.existingInputId && input.adjustsId !== input.existingInputId) {
    return no('WORK_LEAVE.VERSION.CONFLICT');
  }
  return OK;
}

/** Refusal audit fact: code and operation only, never ids or payload. */
export function refusalFact(operation: string, code: string) {
  return { operation, code };
}
