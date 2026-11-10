import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertAttendanceBulkMarkingApproved,
  isAttendanceBulkMarkingApproved,
} from './attendance-bulk-policy.helper';

describe('attendance bulk-marking policy (BP-ATTENDANCE-BULK-001)', () => {
  it('fails closed: bulk marking is not approved for any school by default', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it('refuses with 403 and a typed reason when bulk marking is not approved', () => {
    let thrown: unknown;
    try {
      assertAttendanceBulkMarkingApproved(false);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    const exception = thrown as DomainException;
    expect(exception.getStatus()).toBe(403);
    expect(exception.code).toBe(ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED);
    expect(exception.code).toBe('ATTENDANCE.BULK.NOT_APPROVED');
  });

  it('allows the commit path only when the school approved bulk marking', () => {
    expect(() => assertAttendanceBulkMarkingApproved(true)).not.toThrow();
  });
});
