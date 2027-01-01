import type { AuditFactInput } from '../audit/integrity/audit-fact.types';

/** Release-catalogue operations whose attendance writes record a chained fact. */
export type AttendanceAuditOperation =
  | 'attendance.policy.publish'
  | 'attendance.session.commit'
  | 'attendance.mark.correct'
  | 'attendance.register.mark.correct'
  | 'attendance.register.reopen'
  | 'attendance.register.correction.propose'
  | 'attendance.register.correction.approve'
  | 'attendance.register.correction.reject';

/**
 * The minimum MUTATION fact for an attendance write (feature 15 FR-003,
 * rollout step 2: dual-write beside the legacy audit_logs row in the same
 * transaction). Only ids and the catalogue operation are recorded: no marks,
 * statuses, reasons or learner identifiers.
 */
export function attendanceMutationFact(input: {
  tenantId: string;
  organizationId: string;
  operation: AttendanceAuditOperation;
  actorId: string;
  intentId: string;
  outcomeVersion: number;
  targetRef: string;
}): AuditFactInput {
  return {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    factClass: 'MUTATION',
    catalogueOperationId: input.operation,
    intentId: input.intentId,
    outcomeVersion: input.outcomeVersion,
    principalType: 'USER',
    principalId: input.actorId,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    targetRef: input.targetRef,
  };
}
