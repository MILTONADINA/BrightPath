import { plainToInstance } from 'class-transformer';
import { validate as classValidate } from 'class-validator';
import {
  AttendanceRecordsQueryDto,
  AttendanceStatsQueryDto,
  AttendanceStudentRecordsQueryDto,
  ClassStatsQueryDto,
} from './attendance-query.dto';

// C21: attendance_records.date is a @db.Date column. A timestamp such as
// 2026-03-20T23:00:00-05:00 converts to 2026-03-21T04:00Z, so the filter
// silently queried the wrong school day. Every date filter must accept only
// a calendar date (YYYY-MM-DD).
describe('attendance query DTOs — date-only filters (C21)', () => {
  const cases: Array<[string, new () => object, string]> = [
    ['AttendanceRecordsQueryDto', AttendanceRecordsQueryDto, 'date'],
    ['AttendanceRecordsQueryDto', AttendanceRecordsQueryDto, 'startDate'],
    ['AttendanceRecordsQueryDto', AttendanceRecordsQueryDto, 'endDate'],
    [
      'AttendanceStudentRecordsQueryDto',
      AttendanceStudentRecordsQueryDto,
      'fromDate',
    ],
    [
      'AttendanceStudentRecordsQueryDto',
      AttendanceStudentRecordsQueryDto,
      'toDate',
    ],
    ['AttendanceStatsQueryDto', AttendanceStatsQueryDto, 'startDate'],
    ['AttendanceStatsQueryDto', AttendanceStatsQueryDto, 'endDate'],
    ['ClassStatsQueryDto', ClassStatsQueryDto, 'date'],
  ];

  const check = (cls: new () => object, field: string, value: string) =>
    classValidate(plainToInstance(cls, { [field]: value }));

  it.each(cases)('%s.%s accepts a calendar date', async (_name, cls, field) => {
    expect(await check(cls, field, '2026-03-20')).toHaveLength(0);
  });

  it.each(cases)(
    '%s.%s rejects a timestamp that would shift the UTC day',
    async (_name, cls, field) => {
      const errors = await check(cls, field, '2026-03-20T23:00:00-05:00');
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe(field);
    },
  );

  it.each(cases)(
    '%s.%s rejects an impossible calendar date',
    async (_name, cls, field) => {
      expect((await check(cls, field, '2026-02-31')).length).toBeGreaterThan(0);
    },
  );

  // Date.UTC maps years 0-99 to 1900-1999; the validator must not.
  it.each(['0050-03-01', '0001-01-01', '2024-02-29'])(
    'accepts the real calendar date %s',
    async (value) => {
      expect(
        await check(AttendanceStatsQueryDto, 'startDate', value),
      ).toHaveLength(0);
    },
  );

  it.each([
    '2023-02-29',
    '0050-02-30',
    '2026-13-01',
    ' 2026-03-20',
    '0000-01-01',
  ])('rejects the non-date %p', async (value) => {
    expect(
      (await check(AttendanceStatsQueryDto, 'startDate', value)).length,
    ).toBeGreaterThan(0);
  });
});
