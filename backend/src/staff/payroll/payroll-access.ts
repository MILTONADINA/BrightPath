import { PAYROLL_LIMIT_DEFAULTS } from './payroll-limits';

/**
 * Payroll access rules (FR-018, FR-023, FR-032). Relationship and capability
 * decide access, never a role label. Staff exit fences ordinary payroll
 * capabilities but keeps restricted payment-recovery authority and the
 * employee's own payslips.
 */
export const PAYROLL_STEP_UP_REQUIRED = 'payroll.step_up_required';
export const PAYROLL_STEP_UP_MAX_AGE_MS = 15 * 60 * 1000;

/**
 * Per-principal limits per hour (FR-032, LB-34). Approval and initiation take
 * their values from configuration (payroll-limits.ts); the export entry has no
 * route in Release 1 (OWNER-EXPORT-001), so it stays a spec default.
 */
export const PAYROLL_PRINCIPAL_LIMITS = Object.freeze({
  approve: { max: PAYROLL_LIMIT_DEFAULTS.approve, windowMs: 60 * 60 * 1000 },
  export: { max: 10, windowMs: 60 * 60 * 1000 },
  initiate: { max: PAYROLL_LIMIT_DEFAULTS.initiate, windowMs: 60 * 60 * 1000 },
} as const);

export interface PayrollGrant {
  principalId: string;
  capability: string;
  organizationId: string;
  restrictedRecovery: boolean;
}

export interface PayrollStaffState {
  organizationId: string;
  exitedAt: string | null;
}

export function canReconcileInstruction(input: {
  grant: PayrollGrant | null;
  instruction: { organizationId: string; initiated: boolean };
  staff: PayrollStaffState;
}): boolean {
  const { grant, instruction, staff } = input;
  if (!grant || grant.capability !== 'payroll.reconcile') return false;
  if (grant.organizationId !== instruction.organizationId) return false;
  if (grant.organizationId !== staff.organizationId) return false;
  // Restricted recovery survives exit; it applies only to an initiated payment.
  return grant.restrictedRecovery && instruction.initiated;
}

/** Exit fences every ordinary payroll capability at the effective boundary. */
export function canUseCapabilityAfterExit(staff: PayrollStaffState): boolean {
  return staff.exitedAt === null;
}

export function canReadOwnPayslip(input: {
  viewerEmployeeId: string | null;
  payslipEmployeeId: string;
}): boolean {
  return (
    input.viewerEmployeeId !== null &&
    input.viewerEmployeeId === input.payslipEmployeeId
  );
}

export function assertFreshStepUp(input: {
  authenticatedAt: string | null;
  now: string;
}): { ok: true } | { ok: false; code: string } {
  if (input.authenticatedAt === null)
    return { ok: false, code: PAYROLL_STEP_UP_REQUIRED };
  const age = Date.parse(input.now) - Date.parse(input.authenticatedAt);
  return age >= 0 && age <= PAYROLL_STEP_UP_MAX_AGE_MS
    ? { ok: true }
    : { ok: false, code: PAYROLL_STEP_UP_REQUIRED };
}

export function withinPrincipalLimit(
  operation: keyof typeof PAYROLL_PRINCIPAL_LIMITS,
  countInWindow: number,
): boolean {
  return countInWindow < PAYROLL_PRINCIPAL_LIMITS[operation].max;
}
