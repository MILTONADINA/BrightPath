import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncPushAttendanceDto } from './sync-push-attendance.dto';

const ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';

// Same options validateSyncDto (sync-upsert.helpers.ts) applies before the
// runner does `new Date(dto.date)` into a @db.Date column.
const dateErrors = async (date: unknown) => {
  const errors = await validate(
    plainToInstance(
      SyncPushAttendanceDto,
      { id: ID, class_id: CLASS_ID, date },
      { enableImplicitConversion: false },
    ),
    { whitelist: true, forbidNonWhitelisted: true },
  );
  return errors.find((error) => error.property === 'date');
};

describe('SyncPushAttendanceDto.date (attendance_records @db.Date)', () => {
  it('accepts a plain calendar day', async () => {
    expect(await dateErrors('2026-03-20')).toBeUndefined();
  });

  // Regression: @IsDateString accepted any ISO-8601 instant. The runner then
  // persisted new Date(dto.date), so 2026-03-20T23:00:00-05:00 landed on
  // 2026-03-21 UTC — the wrong school day in the official register.
  it.each([
    '2026-03-20T23:00:00-05:00',
    '2026-03-20T00:00:00.000Z',
    '2026-03-20T12:00:00+03:00',
  ])('rejects the timestamp %s as a non-calendar date', async (date) => {
    expect((await dateErrors(date))?.constraints).toHaveProperty(
      'isCalendarDate',
    );
  });
});
