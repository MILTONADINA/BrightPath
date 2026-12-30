import {
  MANAGER_FORBIDDEN_PARTITIONS,
  type StaffDataPartition,
} from './capabilities/employment-relationships.capabilities';

/**
 * feature-17 nonactivating policy helper (PRODUCT-D2-BPA-EMPLOYMENT-RELATIONSHIPS).
 * Pure decisions only: it enables no operation and carries no secret,
 * provider or tenant value. Services call these so the rule lives in one place.
 */

/** BP-BLUEPRINT-0216-001: both families are separate and unapproved. */
export const HR_FAMILY_STATUS = 'UNAPPROVED' as const;
export const PAYROLL_FAMILY_STATUS = 'UNAPPROVED' as const;

export interface PayrollActivationInput {
  hrStaffRecordExists: boolean;
  subscriptionMentionsPayroll: boolean;
  /** Only the payroll family's own approved profile row could enable it. */
  payrollProfileRowApproved: boolean;
}

/**
 * HR records and subscription text are never inputs to payroll activation.
 * While the payroll family is UNAPPROVED even its own row cannot enable it.
 */
export function payrollFamilyEnabled(input: PayrollActivationInput): boolean {
  if (PAYROLL_FAMILY_STATUS === 'UNAPPROVED') return false;
  return input.payrollProfileRowApproved === true;
}

/** BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001: a hire's only effects. */
export interface HireEffects {
  grantsCreated: readonly never[];
  sessionsCreated: readonly never[];
  /** A requested role only seeds a proposal for the separate grant workflow. */
  proposedRole: string | null;
}

export function hireEffects(requestedRole?: string | null): HireEffects {
  return {
    grantsCreated: [],
    sessionsCreated: [],
    proposedRole: requestedRole ?? null,
  };
}

export type ExitTransitionState = 'scheduled' | 'cancelled' | 'effected';

/** Fencing happens only for a still-scheduled exit at or after its instant. */
export function exitFencingDue(
  transition: { state: ExitTransitionState; effective_at: Date },
  now: Date,
): boolean {
  return (
    transition.state === 'scheduled' &&
    transition.effective_at.getTime() <= now.getTime()
  );
}

/** A cancellation is allowed only before the boundary has been effected. */
export function exitCancellable(
  transition: { state: ExitTransitionState; effective_at: Date },
  now: Date,
): boolean {
  return (
    transition.state === 'scheduled' &&
    transition.effective_at.getTime() > now.getTime()
  );
}

/** BP-EMPLOYMENT-DATA-PURPOSE-001: fields an assignment/contact view may show. */
export const MANAGER_PROJECTION_FIELDS = [
  'id',
  'organization_id',
  'status',
  'effective_from',
  'effective_to',
  'staff_name',
  'assignments',
  'contact',
] as const;

/**
 * Allowlist projection: only listed keys survive, and a partition the viewer
 * does not hold is never copied in. Unknown keys are dropped, not masked.
 */
export function projectEmployment(
  record: Record<string, unknown>,
  heldPartitions: ReadonlySet<StaffDataPartition>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of MANAGER_PROJECTION_FIELDS) {
    if (!(key in record)) continue;
    if (key === 'contact' && !heldPartitions.has('contact')) continue;
    out[key] = record[key];
  }
  return out;
}

/** True when a manager-facing role may read the partition at all. */
export function managerMayReadPartition(
  partition: StaffDataPartition,
): boolean {
  return !MANAGER_FORBIDDEN_PARTITIONS.has(partition);
}

/** BP-EMPLOYMENT-IDENTITY-LINK-001 */
export interface LinkageDecisionInput {
  proofRef: string | null | undefined;
  requestedBy: string;
  verifiedBy: string | null | undefined;
}

export type LinkageDecision =
  | { ok: true }
  | {
      ok: false;
      reason: 'PROOF_MISSING' | 'VERIFIER_MISSING' | 'SELF_VERIFIED';
    };

/** A link needs its own proof and a verifier distinct from the requester. */
export function decideLinkage(input: LinkageDecisionInput): LinkageDecision {
  if (!input.proofRef) return { ok: false, reason: 'PROOF_MISSING' };
  if (!input.verifiedBy) return { ok: false, reason: 'VERIFIER_MISSING' };
  if (input.verifiedBy === input.requestedBy) {
    return { ok: false, reason: 'SELF_VERIFIED' };
  }
  return { ok: true };
}

/**
 * Matching attributes (email, name, phone, government id) produce at most a
 * reviewer signal. They never yield a merge, account, payee or bank link.
 */
export function attributeMatchOutcome(matchingAttributes: readonly string[]): {
  possibleDuplicate: boolean;
  merges: readonly never[];
  accountsCreated: readonly never[];
  payeesCreated: readonly never[];
  bankDestinationsCreated: readonly never[];
} {
  return {
    possibleDuplicate: matchingAttributes.length > 0,
    merges: [],
    accountsCreated: [],
    payeesCreated: [],
    bankDestinationsCreated: [],
  };
}

/** BP-EMPLOYMENT-TERMS-001: half-open periods; a null end is open-ended. */
export function periodsOverlap(
  a: { from: Date; to: Date | null },
  b: { from: Date; to: Date | null },
): boolean {
  const aEnd = a.to?.getTime() ?? Number.POSITIVE_INFINITY;
  const bEnd = b.to?.getTime() ?? Number.POSITIVE_INFINITY;
  return a.from.getTime() < bEnd && b.from.getTime() < aEnd;
}

export type TermsRefusal =
  'LEAF_OUT_OF_SCOPE' | 'PROOF_MISSING' | 'INVALID_PERIOD' | 'OVERLAP';

export function decideEmploymentTerms(input: {
  leafInScope: boolean;
  proofPresent: boolean;
  period: { from: Date; to: Date | null };
  activePeriods: ReadonlyArray<{ from: Date; to: Date | null }>;
}): { ok: true } | { ok: false; reason: TermsRefusal } {
  if (!input.leafInScope) return { ok: false, reason: 'LEAF_OUT_OF_SCOPE' };
  if (!input.proofPresent) return { ok: false, reason: 'PROOF_MISSING' };
  const { from, to } = input.period;
  if (to && to.getTime() <= from.getTime()) {
    return { ok: false, reason: 'INVALID_PERIOD' };
  }
  if (input.activePeriods.some((p) => periodsOverlap(p, input.period))) {
    return { ok: false, reason: 'OVERLAP' };
  }
  return { ok: true };
}
