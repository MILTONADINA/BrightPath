import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAttendanceRecordDto } from './update-attendance-record.dto';

describe('UpdateAttendanceRecordDto date bounds', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-15T12:00:00Z'));
  });

  afterEach(() => jest.useRealTimers());

  // R113-37: the upper bound is UTC-today + 1 DAY, not UTC-today. A tenant in
  // Nairobi (UTC+3) at 01:00 local is still on the previous UTC day, so its
  // legitimate "today" reads one day ahead of the server's — rejecting it 400'd
  // the Flutter client's correct tenant-local date. The exact tenant-calendar
  // bound is enforced on the write path (attendance-tenant-day.helper.ts), so
  // 2026-08-16 is deliberately accepted HERE and 2026-08-17 is not.
  it.each(['2026-08-17', '2024-08-14'])(
    'rejects an illegitimate correction date %s',
    async (date) => {
      const errors = await validate(
        plainToInstance(UpdateAttendanceRecordDto, { date }),
      );
      expect(
        errors.find((error) => error.property === 'date')?.constraints,
      ).toEqual(
        expect.objectContaining({ isReasonableDate: expect.any(String) }),
      );
    },
  );

  it.each(['2026-08-15', '2026-08-16', '2024-08-15'])(
    'preserves a legitimate correction date %s',
    async (date) => {
      expect(
        await validate(plainToInstance(UpdateAttendanceRecordDto, { date })),
      ).toHaveLength(0);
    },
  );

  it('preserves status-only corrections with no date', async () => {
    expect(
      await validate(
        plainToInstance(UpdateAttendanceRecordDto, { status: 'approved' }),
      ),
    ).toHaveLength(0);
  });
});
