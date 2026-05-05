import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAttendanceRecordDto } from './create-attendance-record.dto';

describe('CreateAttendanceRecordDto', () => {
  it('should validate a valid DTO', async () => {
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: '2026-03-20',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with invalid date string (non-string)', async () => {
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: 12345,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with invalid date (NaN date)', async () => {
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with future date beyond tomorrow', async () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: futureDate.toISOString().split('T')[0],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with date older than 2 years', async () => {
    const oldDate = new Date();
    oldDate.setFullYear(oldDate.getFullYear() - 3);
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: oldDate.toISOString().split('T')[0],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should use defaultMessage for IsReasonableDate', async () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: futureDate.toISOString().split('T')[0],
    });
    const errors = await validate(dto);
    const dateError = errors.find((e) => e.property === 'date');
    expect(dateError).toBeDefined();
  });
});
