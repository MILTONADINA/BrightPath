import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { MAX_BULK_TIMETABLE_ENTRIES } from './timetable.dto';
import {
  ReplaceTimetableEntriesDto,
  ReplaceTimetableEntryDto,
} from './replace-timetable-entries.dto';

const U = (n: number) =>
  `3f2b8c1e-4d5a-4e6f-8a7b-9c0d1e2f${String(n).padStart(4, '0')}`;
const entry = (over: Record<string, unknown> = {}) => ({
  class_section_id: U(1),
  subject_id: U(2),
  period_number: 1,
  day_of_week: 'monday',
  start_time: '08:00',
  end_time: '08:45',
  ...over,
});
const check = (body: unknown) =>
  validateSync(plainToInstance(ReplaceTimetableEntriesDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('ReplaceTimetableEntriesDto', () => {
  it('accepts an empty array (explicit clear) and a valid entry set', () => {
    expect(check({ entries: [] })).toHaveLength(0);
    expect(check({ entries: [entry()] })).toHaveLength(0);
  });

  it('transforms each row into a ReplaceTimetableEntryDto and validates it', () => {
    const dto = plainToInstance(ReplaceTimetableEntriesDto, {
      entries: [entry()],
    });
    expect(dto.entries[0]).toBeInstanceOf(ReplaceTimetableEntryDto);
    expect(
      check({ entries: [entry({ class_section_id: 'nope' })] }).length,
    ).toBeGreaterThan(0);
  });

  it('forbids a per-row timetable_id: the route owns it, so a cross-timetable intent is refused', () => {
    expect(
      check({ entries: [entry({ timetable_id: U(9) })] }).length,
    ).toBeGreaterThan(0);
  });

  it('refuses a non-array and a set over the bulk cap', () => {
    expect(check({ entries: 'x' }).length).toBeGreaterThan(0);
    expect(
      check({
        entries: new Array(MAX_BULK_TIMETABLE_ENTRIES + 1)
          .fill(0)
          .map(() => entry()),
      }).length,
    ).toBeGreaterThan(0);
  });
});
