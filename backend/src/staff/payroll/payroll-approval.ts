import { canonicalPersonId } from '../../auth/canonical-ids.helper';
/**
 * Independent approval bound to exact digests (FR-001, FR-002, US-29.3).
 * An approval names the approver, run version, cohort digest, calculation
 * digest and time. Any change to those digests invalidates it before export.
 */
export const PAYROLL_CAPABILITY_APPROVE = 'payroll.approve';
export const PAYROLL_SELF_APPROVAL_DENIED = 'payroll.self_approval_denied';
export const PAYROLL_APPROVAL_STALE = 'payroll.approval_stale';
export const PAYROLL_APPROVAL_POLICY_MISSING =
  'payroll.approval_policy_missing';
export const PAYROLL_CAPABILITY_MISSING = 'payroll.capability_missing';

export interface PayrollRunRef {
  id: string;
  version: number;
  cohortDigest: string;
  calculationDigest: string;
}

export interface PayrollApproval {
  readonly runId: string;
  readonly runVersion: number;
  readonly approverId: string;
  readonly cohortDigest: string;
  readonly calculationDigest: string;
  readonly approvedAt: string;
  readonly status: 'APPROVED' | 'INVALIDATED';
  readonly invalidatedReason: 'SOURCE_CHANGED' | null;
}

export interface PayrollApprovalPolicy {
  /** Set by the profile; there is no default. Missing policy refuses. */
  separationOfDuties: boolean | undefined;
}

export interface PayrollApprovalRequest {
  run: PayrollRunRef;
  preparerId: string;
  approverId: string;
  approverCapabilities: readonly string[];
  policy: PayrollApprovalPolicy;
  approvedAt: string;
}

export type PayrollApprovalOutcome =
  | { ok: true; approval: PayrollApproval; replay: boolean }
  | { ok: false; code: string };

export function approveRun(
  request: PayrollApprovalRequest,
  existing: readonly PayrollApproval[],
): PayrollApprovalOutcome {
  if (request.policy.separationOfDuties === undefined) {
    return { ok: false, code: PAYROLL_APPROVAL_POLICY_MISSING };
  }
  if (!request.approverCapabilities.includes(PAYROLL_CAPABILITY_APPROVE)) {
    return { ok: false, code: PAYROLL_CAPABILITY_MISSING };
  }
  // D29-OWN-WORK: never the preparer, whatever the profile flag says.
  if (
    canonicalPersonId(request.approverId) ===
    canonicalPersonId(request.preparerId)
  ) {
    return { ok: false, code: PAYROLL_SELF_APPROVAL_DENIED };
  }
  const replay = existing.find(
    (a) =>
      a.status === 'APPROVED' &&
      a.approverId === request.approverId &&
      a.runVersion === request.run.version &&
      a.calculationDigest === request.run.calculationDigest &&
      a.cohortDigest === request.run.cohortDigest,
  );
  if (replay) {
    return { ok: true, approval: replay, replay: true };
  }
  return {
    ok: true,
    replay: false,
    approval: Object.freeze({
      runId: request.run.id,
      runVersion: request.run.version,
      approverId: request.approverId,
      cohortDigest: request.run.cohortDigest,
      calculationDigest: request.run.calculationDigest,
      approvedAt: request.approvedAt,
      status: 'APPROVED',
      invalidatedReason: null,
    }),
  };
}

/** An approval is current only while it binds the run's exact digests. */
export function isApprovalCurrent(
  approval: PayrollApproval,
  run: PayrollRunRef,
): boolean {
  return (
    approval.status === 'APPROVED' &&
    approval.runId === run.id &&
    approval.runVersion === run.version &&
    approval.cohortDigest === run.cohortDigest &&
    approval.calculationDigest === run.calculationDigest
  );
}

/** Returns an invalidated copy; the approval record itself is never edited. */
export function invalidateApproval(approval: PayrollApproval): PayrollApproval {
  return Object.freeze({
    ...approval,
    status: 'INVALIDATED',
    invalidatedReason: 'SOURCE_CHANGED',
  });
}

/** Export is refused unless a current approval binds the run (FR-002). */
export function assertExportAllowed(
  approvals: readonly PayrollApproval[],
  run: PayrollRunRef,
): { ok: true } | { ok: false; code: string } {
  const current = approvals.some((a) => isApprovalCurrent(a, run));
  return current ? { ok: true } : { ok: false, code: PAYROLL_APPROVAL_STALE };
}
