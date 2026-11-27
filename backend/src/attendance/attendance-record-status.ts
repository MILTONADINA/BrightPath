/**
 * The one record-status vocabulary for attendance_records.status. Write paths
 * (session create, bulk mark) and the teacher stats aggregate read these
 * constants, so every stored status is one the stats can count.
 *
 * `completed` is SYSTEM-SET: only the bulk-mark path writes it, after every
 * entry of the register is written. No caller may set it directly, so the
 * record-update (PATCH) contract accepts ATTENDANCE_RECORD_CALLER_STATUSES only.
 */
export const ATTENDANCE_RECORD_STATUS = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  COMPLETED: 'completed',
} as const;

export const ATTENDANCE_RECORD_STATUSES = [
  ATTENDANCE_RECORD_STATUS.DRAFT,
  ATTENDANCE_RECORD_STATUS.SUBMITTED,
  ATTENDANCE_RECORD_STATUS.APPROVED,
  ATTENDANCE_RECORD_STATUS.COMPLETED,
];

/** Statuses a caller may request on PATCH; `completed` is system-set (above). */
export const ATTENDANCE_RECORD_CALLER_STATUSES = [
  ATTENDANCE_RECORD_STATUS.DRAFT,
  ATTENDANCE_RECORD_STATUS.SUBMITTED,
  ATTENDANCE_RECORD_STATUS.APPROVED,
];
