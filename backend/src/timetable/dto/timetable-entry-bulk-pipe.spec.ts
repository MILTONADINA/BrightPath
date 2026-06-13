import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import {
  CreateTimetableEntryDto,
  BulkTimetableEntriesArrayPipe,
  MAX_BULK_TIMETABLE_ENTRIES,
} from './timetable.dto';

// R18-07: POST /timetables/entries/bulk took a top-level array body
// (`@Body() dtos: CreateTimetableEntryDto[]`) which the global ValidationPipe
// SKIPS, so element validation, whitelisting and a size cap were all absent —
// raw client elements were spread straight into createMany. The pipe restores
// the per-element contract. These tests fail against the pre-fix endpoint.
describe('BulkTimetableEntriesArrayPipe (R18-07)', () => {
  const pipe = new BulkTimetableEntriesArrayPipe();
  const meta: ArgumentMetadata = { type: 'body', metatype: Array, data: '' };

  const validEntry = (): Record<string, unknown> => ({
    timetable_id: '11111111-1111-4111-8111-111111111111',
    day_of_week: 'monday',
    start_time: '08:00',
    end_time: '08:40',
  });

  it('accepts and transforms a valid array of entries', async () => {
    const result = await pipe.transform([validEntry()], meta);
    expect(result).toHaveLength(1);
    expect(result[0]).toBeInstanceOf(CreateTimetableEntryDto);
    expect(result[0].day_of_week).toBe('monday');
  });

  it('rejects an element with a non-whitelisted extra field (mass-assignment)', async () => {
    const poisoned = { ...validEntry(), id: 'attacker-supplied-id' };
    await expect(pipe.transform([poisoned], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with an out-of-enum day_of_week', async () => {
    const bad = { ...validEntry(), day_of_week: 'someday' };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with a malformed start_time (not HH:MM)', async () => {
    const bad = { ...validEntry(), start_time: '8am' };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it(`rejects an array larger than ${MAX_BULK_TIMETABLE_ENTRIES}`, async () => {
    const oversized = Array.from(
      { length: MAX_BULK_TIMETABLE_ENTRIES + 1 },
      validEntry,
    );
    await expect(pipe.transform(oversized, meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it(`accepts an array exactly at the ${MAX_BULK_TIMETABLE_ENTRIES} cap`, async () => {
    const atCap = Array.from(
      { length: MAX_BULK_TIMETABLE_ENTRIES },
      validEntry,
    );
    const result = await pipe.transform(atCap, meta);
    expect(result).toHaveLength(MAX_BULK_TIMETABLE_ENTRIES);
  });
});
