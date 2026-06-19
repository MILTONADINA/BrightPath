import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ImportStudentRecordDto } from './import-student-record.dto';

// R-input-validation: import-path status was a bare @IsString, so a CSV import
// could persist any free-text current_status. It now mirrors the update path's
// @IsIn(STUDENT_STATUSES) enum guard so both write paths agree.
describe('ImportStudentRecordDto', () => {
  const base = {
    profile_id: '11111111-1111-1111-1111-111111111111',
    admission_number: 'ADM-001',
  };

  it.each([
    'active',
    'inactive',
    'enrolled',
    'graduated',
    'transferred',
    'withdrawn',
    'suspended',
  ])('accepts the valid status %s', async (status) => {
    const dto = plainToInstance(ImportStudentRecordDto, { ...base, status });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeUndefined();
  });

  it('rejects an unknown status', async () => {
    const dto = plainToInstance(ImportStudentRecordDto, {
      ...base,
      status: 'banana',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });
});
