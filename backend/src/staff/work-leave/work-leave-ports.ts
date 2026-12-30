/**
 * Adapters for facts BPA-WORK-AND-LEAVE does not own. No provider is approved
 * in this build, so every shipped adapter answers "unknown" (null) and the
 * calling operation refuses rather than guessing:
 *
 * - conflict of interest (relationship/grievance data: BPA-EMPLOYMENT-RELATIONSHIPS);
 * - QR device + identity binding contract (O-43-1(b): QR capture not built);
 * - card-to-person assignment (O-43-1(b): card capture not built);
 * - frozen payroll cohorts (BPA-PAYROLL owns cohorts; none exist yet).
 */

export interface ConflictCheckPort {
  /** true = conflicted, false = verified unconflicted, null = unknown (refuse). */
  isConflicted(
    tenantId: string,
    actorUserId: string,
    subjectStaffId: string,
    purpose: 'LEAVE_DECISION' | 'TIMESHEET_APPROVAL' | 'ASSESSMENT',
  ): Promise<boolean | null>;
}

export interface QrBindingPort {
  binding(
    tenantId: string,
    organizationId: string,
    deviceId: string,
  ): Promise<{ boundDeviceId: string; boundStaffId: string } | null>;
}

export interface CardBindingPort {
  currentHolder(
    tenantId: string,
    organizationId: string,
    cardRef: string,
  ): Promise<string | null>;
}

export interface PayrollCohortPort {
  cohort(
    tenantId: string,
    cohortId: string,
  ): Promise<{ frozen: boolean; organization_id: string } | null>;
}

export interface WorkLeavePorts {
  conflicts: ConflictCheckPort;
  qr: QrBindingPort;
  card: CardBindingPort;
  payroll: PayrollCohortPort;
}

export const WORK_LEAVE_PORTS = Symbol('WORK_LEAVE_PORTS');

export const UNCONFIGURED_WORK_LEAVE_PORTS: WorkLeavePorts = {
  conflicts: { isConflicted: () => Promise.resolve(null) },
  qr: { binding: () => Promise.resolve(null) },
  card: { currentHolder: () => Promise.resolve(null) },
  payroll: { cohort: () => Promise.resolve(null) },
};
