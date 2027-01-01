import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../organization-scope.helper';

/**
 * BPA-WORK-AND-LEAVE (features/feature-43-work-and-leave.md) capability
 * vocabulary. Role labels (`HOD`, `ADMIN`, `PRINCIPAL`) create no authority for
 * these operations (Data Ownership & Isolation, "Approver"): every operation
 * names exactly one capability below and asks the grant port for the schools
 * in which the caller holds it.
 *
 * Grants are deny-by-default. The shipped provider reads the stored named
 * school grants of the two leave capabilities (J097) and answers null for every
 * other one; {@link DENY_ALL_WORK_LEAVE_GRANTS} is the constructor default of
 * readers that were given no source. Self-service operations (own leave request, own notice
 * acknowledgement, own assessment response) need no grant: the caller's staff
 * id is derived from the authenticated principal, never from the request.
 */
export const WORK_LEAVE_CAPABILITIES = {
  RELATIONSHIP_RECORD: 'employment.relationship.record',
  TERMS_CHANGE: 'employment.terms.change',
  TERMS_NOTICE: 'employment.terms.notice',
  TERMS_READ: 'employment.terms.read',
  SCHEDULE_PUBLISH: 'employment.schedule.publish',
  CLOCK_MANUAL: 'employment.clock.manual',
  CLOCK_QR: 'employment.clock.qr',
  CLOCK_CARD: 'employment.clock.card',
  CLOCK_LOCATION: 'employment.clock.location',
  CLOCK_BIOMETRIC: 'employment.clock.biometric',
  CAPTURE_READ: 'employment.capture.read',
  TIME_READ: 'employment.time.read',
  TIMESHEET_PREPARE: 'employment.timesheet.prepare',
  TIMESHEET_APPROVE: 'employment.timesheet.approve',
  LEAVE_POLICY_DRAFT: 'employment.leave.policy.draft',
  LEAVE_POLICY_PUBLISH: 'employment.leave.policy.publish',
  LEAVE_REQUEST: 'employment.leave.request',
  LEAVE_DECIDE: 'employment.leave.decide',
  LEAVE_READ: 'employment.leave.read',
  LEAVE_EMERGENCY_RECORD: 'employment.leave.emergency.record',
  ASSESSMENT_CRITERIA_PUBLISH: 'employment.assessment.criteria.publish',
  ASSESSMENT_RECORD: 'employment.assessment.record',
  PAYROLL_INPUT_ADMIT: 'payroll.input.admit',
} as const;

export type WorkLeaveCapability =
  (typeof WORK_LEAVE_CAPABILITIES)[keyof typeof WORK_LEAVE_CAPABILITIES];

/**
 * Answers the schools in which `actorUserId` holds `capability`, or null when
 * the caller holds it nowhere. Never derived from role labels.
 */
export interface WorkLeaveGrantPort {
  scopeFor(
    tenantId: string,
    actorUserId: string,
    capability: WorkLeaveCapability,
    /** The writing transaction, to read the grant again under its lock. */
    tx?: Prisma.TransactionClient,
  ): Promise<ActorOrganizationScope | null>;
}

/** Injection token for the grant port. */
export const WORK_LEAVE_GRANTS = Symbol('WORK_LEAVE_GRANTS');

/** Grants nothing. */
export const DENY_ALL_WORK_LEAVE_GRANTS: WorkLeaveGrantPort = {
  scopeFor: () => Promise.resolve(null),
};
