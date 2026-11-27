import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ImportStudentRecordDto } from './import-student-record.dto';

// R-input-validation: import-path status was a bare @IsString, so a CSV import
// could persist any free-text current_status. It now mirrors the update path's
// @IsIn(STUDENT_STATUSES) enum guard so both write paths agree.
describe('ImportStudentRecordDto', () => {
  const base = {
    profile_id: '11111111-1111-4111-8111-111111111111',
    admission_number: 'ADM-001',
    date_of_birth: '2012-03-04',
    gender: 'female',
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

  it.each(['date_of_birth', 'gender'])(
    'requires authoritative %s instead of fabricating identity data',
    async (field) => {
      const input = { ...base, status: 'active' } as Record<string, unknown>;
      delete input[field];
      const errors = await validate(
        plainToInstance(ImportStudentRecordDto, input),
      );
      expect(errors.find((error) => error.property === field)).toBeDefined();
    },
  );

  it('accepts a fully specified legitimate import identity', async () => {
    const dto = plainToInstance(ImportStudentRecordDto, {
      ...base,
      status: 'active',
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});
