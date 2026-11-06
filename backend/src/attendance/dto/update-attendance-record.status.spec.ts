import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAttendanceRecordDto } from './update-attendance-record.dto';

// C10: the record status a write path stores (mark path: 'draft' then
// 'completed') must be a value the record-update contract accepts, or the
// stored vocabulary and the accepted vocabulary diverge.
describe('UpdateAttendanceRecordDto status vocabulary', () => {
  it.each(['draft', 'completed', 'submitted', 'approved'])(
    'accepts record status %s',
    async (status) => {
      const errors = await validate(
        plainToInstance(UpdateAttendanceRecordDto, { status }),
      );
      expect(errors).toHaveLength(0);
    },
  );
});
