import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * BP-ATTENDANCE-BULK-001 (FR-003): bulk marking is available only if the school
 * separately approved it. No approved school-policy representation exists yet
 * (LB-07 leaves "mark all remaining as present" open; FIRST_SCHOOL_PORTAL_V1
 * lists the row as Disabled). Fail closed: every school is refused until an
 * approved source is defined by the owner. Do not add an enabling switch the
 * specification does not name.
 */
export function isAttendanceBulkMarkingApproved(): boolean {
  return false;
}

export function assertAttendanceBulkMarkingApproved(approved: boolean): void {
  if (approved) return;
  throw new DomainException(
    ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED,
    'Bulk attendance marking is not approved for this school',
  );
}
