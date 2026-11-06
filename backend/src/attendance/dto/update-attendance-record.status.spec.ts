import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAttendanceRecordDto } from './update-attendance-record.dto';

// C10: one stored vocabulary; PATCH accepts only the caller-settable subset.
// 'completed' is system-set by the bulk-mark path once every entry is written,
// so a caller setting it directly would skip that completeness rule.
describe('UpdateAttendanceRecordDto status vocabulary', () => {
  it.each(['draft', 'submitted', 'approved'])(
    'accepts record status %s',
    async (status) => {
      const errors = await validate(
        plainToInstance(UpdateAttendanceRecordDto, { status }),
      );
      expect(errors).toHaveLength(0);
    },
  );

  it('rejects the system-set status completed', async () => {
    const errors = await validate(
      plainToInstance(UpdateAttendanceRecordDto, { status: 'completed' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
