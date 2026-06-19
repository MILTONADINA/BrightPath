import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateStudentStatusDto } from './update-student-status.dto';

// R-input-validation: status was a bare @IsString persisted to
// students.current_status VarChar(50). It is now bounded with @MaxLength(50)
// and constrained with @IsIn to the known status set. 'enrolled' must be
// accepted because the read/enroll paths persist it.
describe('UpdateStudentStatusDto', () => {
  it.each([
    'active',
    'inactive',
    'enrolled',
    'graduated',
    'transferred',
    'withdrawn',
    'suspended',
  ])('accepts the valid status %s', async (status) => {
    const dto = plainToInstance(UpdateStudentStatusDto, { status });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unknown status', async () => {
    const dto = plainToInstance(UpdateStudentStatusDto, { status: 'banana' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('rejects an over-long status (>50 chars)', async () => {
    const dto = plainToInstance(UpdateStudentStatusDto, {
      status: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });

  it('rejects a missing status', async () => {
    const dto = plainToInstance(UpdateStudentStatusDto, {});
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'status')).toBeDefined();
  });
});
