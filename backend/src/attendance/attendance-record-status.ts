/**
 * The one record-status vocabulary for attendance_records.status. Write paths
 * (session create, bulk mark), the record-update DTO and the teacher stats
 * aggregate all read these constants, so a status a write path stores is always
 * a status the update contract accepts and the stats can count.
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
