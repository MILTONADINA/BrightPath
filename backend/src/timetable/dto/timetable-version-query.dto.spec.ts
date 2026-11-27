import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  TimetableVersionCurrentQueryDto,
  TimetableVersionPageQueryDto,
} from './timetable-version.dto';

describe('timetable version query DTOs', () => {
  it('coerces numeric query strings on the current-view query', () => {
    const dto = plainToInstance(TimetableVersionCurrentQueryDto, {
      limit: '25',
      cursor: '3',
      since_pointer_version: '9',
    });
    expect(dto.limit).toBe(25);
    expect(dto.cursor).toBe(3);
    expect(dto.since_pointer_version).toBe(9);
    expect(
      validateSync(dto).filter((e) =>
        ['limit', 'cursor', 'since_pointer_version'].includes(e.property),
      ),
    ).toEqual([]);
  });

  it('rejects non-integer numeric fields on the current-view query', () => {
    const dto = plainToInstance(TimetableVersionCurrentQueryDto, {
      limit: '2.5',
    });
    expect(validateSync(dto).map((e) => e.property)).toContain('limit');
  });

  it('coerces and validates the page limit', () => {
    const ok = plainToInstance(TimetableVersionPageQueryDto, { limit: '10' });
    expect(ok.limit).toBe(10);
    expect(validateSync(ok)).toEqual([]);
    const bad = plainToInstance(TimetableVersionPageQueryDto, { limit: 'abc' });
    expect(validateSync(bad).map((e) => e.property)).toContain('limit');
  });
});
