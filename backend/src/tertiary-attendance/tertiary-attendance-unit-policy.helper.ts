import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-002 / US-85.2: the attendance unit and its denominator come only from the exact
 * approved policy version. Lecture, tutorial and lab sessions may carry different
 * registrations, exemptions and accommodations. No universal threshold (such as 75
 * percent) is a default: a missing rule yields pending review, never an inherited
 * percentage, and zero scheduled sessions leave the denominator undefined.
 */
export const ATTENDANCE_UNITS = [
  'offering',
  'session',
  'cohort',
  'competency_activity',
  'placement',
] as const;
export type AttendanceUnit = (typeof ATTENDANCE_UNITS)[number];

export interface UnitRule {
  unit: AttendanceUnit;
  /** Session kinds counted toward this unit (empty for placement or activity units). */
  sessionKinds: readonly string[];
  /** Threshold as a fraction 0..1 from the approved policy; never defaulted. */
  threshold: number;
}

export interface AttendancePolicyVersion {
  policyId: string;
  version: number;
  approved: boolean;
  rules: Readonly<Record<string, UnitRule>>;
}

export interface ScheduledItem {
  id: string;
  kind: string;
}

export interface LearnerRegistration {
  learnerId: string;
  /** Unit key the learner is registered against (offering, placement, ...). */
  unitKey: string;
  /** Session kinds the learner is registered for (e.g. lecture but not lab). */
  registeredKinds: readonly string[];
  exemptItemIds: readonly string[];
  /** Approved accommodations that excuse named items from the denominator. */
  accommodatedItemIds: readonly string[];
}

export type UnitResolution =
  | {
      status: 'resolved';
      policyId: string;
      policyVersion: number;
      unit: AttendanceUnit;
      threshold: number;
      denominator: number | null;
      countedItemIds: string[];
    }
  | { status: 'pending_review'; code: ErrorCode; reason: string };

function pending(reason: string): UnitResolution {
  return {
    status: 'pending_review',
    code: ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
    reason,
  };
}

export function attendanceUnit(
  policy: AttendancePolicyVersion | null | undefined,
  registration: LearnerRegistration,
  scheduled: readonly ScheduledItem[],
): UnitResolution {
  if (!policy || !policy.approved)
    return pending('policy_missing_or_unapproved');
  const rule = policy.rules[registration.unitKey];
  if (!rule) return pending('rule_missing');
  if (!(ATTENDANCE_UNITS as readonly string[]).includes(rule.unit)) {
    return pending('unit_not_approved');
  }
  if (
    typeof rule.threshold !== 'number' ||
    !Number.isFinite(rule.threshold) ||
    rule.threshold <= 0 ||
    rule.threshold > 1
  ) {
    return pending('threshold_missing');
  }
  const excluded = new Set([
    ...registration.exemptItemIds,
    ...registration.accommodatedItemIds,
  ]);
  const counted = scheduled.filter((item) => {
    if (excluded.has(item.id)) return false;
    if (rule.sessionKinds.length === 0) return true;
    return (
      rule.sessionKinds.includes(item.kind) &&
      registration.registeredKinds.includes(item.kind)
    );
  });
  return {
    status: 'resolved',
    policyId: policy.policyId,
    policyVersion: policy.version,
    unit: rule.unit,
    threshold: rule.threshold,
    // Zero scheduled items: undefined, never 0 or 100 percent.
    denominator: counted.length === 0 ? null : counted.length,
    countedItemIds: counted.map((c) => c.id),
  };
}

export interface EligibilityDecision {
  adverse: boolean;
  authorisedBy: string | null;
  noticeIssued: boolean;
  appealAvailable: boolean;
}

/** An adverse eligibility decision is valid only if authorised and it keeps notice and appeal. */
export function adverseDecisionRetainsRights(d: EligibilityDecision): boolean {
  if (!d.adverse) return true;
  return !!d.authorisedBy && d.noticeIssued && d.appealAvailable;
}
