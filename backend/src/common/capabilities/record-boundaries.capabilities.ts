import type { AppRole } from '../../auth/app-roles';

/**
 * Feature 31 (record boundaries) operation vocabulary and grants for the
 * records under backend/src/record-boundaries: internal transfers, attendance
 * exports, debt write-offs, report-card issues, statement receipts and
 * message audiences (features/feature-31-record-boundaries.md).
 *
 * The ids below are proposed working ids; LB-09 assigns the final
 * `catalogue_operation_id` values.
 *
 * Grants are DENY-BY-DEFAULT. OWNER-GRANT-001 (which role holds which
 * capability at the first school) is undecided, so no role is granted any
 * operation here. A role label never creates authority (CLAUDE.md rule 10).
 * RolesGuard fails closed on an empty role list, so every route below answers
 * 403 until the owner decides the grant.
 */
export const RECORD_BOUNDARY_OPERATIONS = {
  TRANSFER_REQUEST: 'record-boundaries.transfer.request',
  TRANSFER_SOURCE_DECIDE: 'record-boundaries.transfer.source-decision',
  TRANSFER_DESTINATION_DECIDE:
    'record-boundaries.transfer.destination-decision',
  TRANSFER_READ: 'record-boundaries.transfer.read',
  ATTENDANCE_EXPORT_GENERATE: 'record-boundaries.attendance-export.generate',
  ATTENDANCE_EXPORT_RETRIEVE: 'record-boundaries.attendance-export.retrieve',
  WRITEOFF_PREPARE: 'record-boundaries.writeoff.prepare',
  WRITEOFF_APPROVE: 'record-boundaries.writeoff.approve',
  REPORT_CARD_ISSUE: 'record-boundaries.report-card.issue',
  REPORT_CARD_REISSUE: 'record-boundaries.report-card.reissue',
  REPORT_CARD_ISSUE_READ: 'record-boundaries.report-card.issue.read',
  STATEMENT_RECEIPT_ISSUE: 'record-boundaries.statement-receipt.issue',
  STATEMENT_RECEIPT_CORRECT: 'record-boundaries.statement-receipt.correct',
  STATEMENT_RECEIPT_DELIVER: 'record-boundaries.statement-receipt.deliver',
  STATEMENT_RECEIPT_READ: 'record-boundaries.statement-receipt.read',
  MESSAGE_CLASS_SEND: 'record-boundaries.message.class.send',
  MESSAGE_DIRECT_SEND: 'record-boundaries.message.direct.send',
  MESSAGE_GROUP_SEND: 'record-boundaries.message.group.send',
  ATTENDANCE_PROJECTION_LEARNER_READ:
    'record-boundaries.attendance-projection.learner.read',
  ATTENDANCE_PROJECTION_ROSTER_READ:
    'record-boundaries.attendance-projection.roster.read',
  /**
   * FR-015: showing an attendance warning is its own capability. Unapproved, a
   * projection carries no warning claim at all; a percentage alone never
   * creates one.
   */
  ATTENDANCE_WARNING_DISPLAY: 'record-boundaries.attendance-warning.display',
} as const;

export type RecordBoundaryOperation =
  (typeof RECORD_BOUNDARY_OPERATIONS)[keyof typeof RECORD_BOUNDARY_OPERATIONS];

const OPS = RECORD_BOUNDARY_OPERATIONS;

/**
 * Role grants per operation. The report-card ISSUE ids are retired here for the
 * issue routes, which read named school grants (default 21); the delivery
 * routes still read this map and refuse. Every list is empty until
 * OWNER-GRANT-001 is
 * decided; an empty list denies the operation for every caller. Generate and
 * retrieve, prepare and approve, and the two transfer decisions are separate
 * operations so the owner can grant them to different roles.
 */
export const RECORD_BOUNDARY_GRANTS: Readonly<
  Record<RecordBoundaryOperation, readonly AppRole[]>
> = Object.freeze({
  [OPS.TRANSFER_REQUEST]: [],
  [OPS.TRANSFER_SOURCE_DECIDE]: [],
  [OPS.TRANSFER_DESTINATION_DECIDE]: [],
  [OPS.TRANSFER_READ]: [],
  [OPS.ATTENDANCE_EXPORT_GENERATE]: [],
  [OPS.ATTENDANCE_EXPORT_RETRIEVE]: [],
  [OPS.WRITEOFF_PREPARE]: [],
  [OPS.WRITEOFF_APPROVE]: [],
  [OPS.REPORT_CARD_ISSUE]: [],
  [OPS.REPORT_CARD_REISSUE]: [],
  [OPS.REPORT_CARD_ISSUE_READ]: [],
  [OPS.STATEMENT_RECEIPT_ISSUE]: [],
  [OPS.STATEMENT_RECEIPT_CORRECT]: [],
  [OPS.STATEMENT_RECEIPT_DELIVER]: [],
  [OPS.STATEMENT_RECEIPT_READ]: [],
  [OPS.MESSAGE_CLASS_SEND]: [],
  [OPS.MESSAGE_DIRECT_SEND]: [],
  [OPS.MESSAGE_GROUP_SEND]: [],
  [OPS.ATTENDANCE_PROJECTION_LEARNER_READ]: [],
  [OPS.ATTENDANCE_PROJECTION_ROSTER_READ]: [],
  [OPS.ATTENDANCE_WARNING_DISPLAY]: [],
});

/** The roles a route declares with @Roles for one operation (empty = denied). */
export function recordBoundaryRoles(
  operation: RecordBoundaryOperation,
): AppRole[] {
  return [...RECORD_BOUNDARY_GRANTS[operation]];
}

/** True when one of the caller's school-scoped roles is granted the operation. */
export function isRecordBoundaryGranted(
  operation: RecordBoundaryOperation,
  roles: readonly string[],
): boolean {
  const granted: readonly string[] = RECORD_BOUNDARY_GRANTS[operation];
  return roles.some((role) => granted.includes(role));
}

/**
 * Operations FIRST_SCHOOL_PORTAL_V1 does not admit (Release Status: transfer and
 * write-off are list C, report cards and messages are list B owner-decision
 * candidates, export generation and receipts wait on OWNER-EXPORT-001 / LB-05).
 * The report-card issue routes left this set: named school grants admit them and
 * the release fence keeps them off (default 21).
 * Each is refused in its service by its own `is...Approved()` helper before any
 * domain read; this set is the single list of what those helpers cover.
 */
export const RECORD_BOUNDARY_PROFILE_DENIED: ReadonlySet<RecordBoundaryOperation> =
  new Set<RecordBoundaryOperation>([
    OPS.TRANSFER_REQUEST,
    OPS.TRANSFER_SOURCE_DECIDE,
    OPS.TRANSFER_DESTINATION_DECIDE,
    OPS.ATTENDANCE_EXPORT_GENERATE,
    OPS.WRITEOFF_PREPARE,
    OPS.WRITEOFF_APPROVE,
    OPS.STATEMENT_RECEIPT_ISSUE,
    OPS.STATEMENT_RECEIPT_CORRECT,
    OPS.STATEMENT_RECEIPT_DELIVER,
    OPS.MESSAGE_CLASS_SEND,
    OPS.MESSAGE_DIRECT_SEND,
    OPS.MESSAGE_GROUP_SEND,
  ]);
