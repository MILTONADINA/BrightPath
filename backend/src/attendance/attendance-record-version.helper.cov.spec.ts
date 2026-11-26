import { ConflictException } from '@nestjs/common';
import { advanceAttendanceRecordVersions } from './attendance-record-version.helper';

describe('advanceAttendanceRecordVersions', () => {
  it('conflicts when a register row disappeared inside the transaction', async () => {
    const tx = {
      attendance_records: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
    };
    await expect(
      advanceAttendanceRecordVersions(tx as never, ['reg-1'], 'tenant-1', [
        'org-1',
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.attendance_records.updateMany).not.toHaveBeenCalled();
  });
});
