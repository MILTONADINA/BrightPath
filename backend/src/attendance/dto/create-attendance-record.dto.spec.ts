import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAttendanceRecordDto } from './create-attendance-record.dto';
import {
  pinClock,
  restoreClock,
} from '../../common/testing/fixed-clock.spec-helper';

// IsReasonableDate reads the real clock: pin it and derive the valid date from it.
const NOW = new Date('2026-03-21T12:00:00Z');
const VALID_DATE = new Date(NOW.getTime() - 86_400_000)
  .toISOString()
  .slice(0, 10);

describe('CreateAttendanceRecordDto', () => {
  beforeEach(() => pinClock(NOW));
  afterEach(restoreClock);

  it('should validate a valid DTO', async () => {
    const dto = plainToInstance(CreateAttendanceRecordDto, {
      class_id: '550e8400-e29b-41d4-a716-446655440000',
      date: VALID_DATE,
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
