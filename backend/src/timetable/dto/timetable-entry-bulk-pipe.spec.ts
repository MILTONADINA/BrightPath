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
    // class_section_id, subject_id + period_number are NOT-NULL columns and now
    // REQUIRED on CreateTimetableEntryDto (R39-04) — a bulk element must carry
    // all three.
    class_section_id: '22222222-2222-4222-8222-222222222222',
    subject_id: '33333333-3333-4333-8333-333333333333',
    period_number: 1,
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

  it('keeps the array-shape error for a non-array body', async () => {
    try {
      await pipe.transform({ entries: [validEntry()] }, meta);
      throw new Error('expected non-array timetable payload rejection');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as Error).message).not.toContain(
        `exceeds the ${MAX_BULK_TIMETABLE_ENTRIES}-row limit`,
      );
    }
  });

  // R39-04: period_number + class_section_id back NOT-NULL columns and must be
  // REQUIRED. These assertions fail against the pre-fix DTO, where both were
  // omitted/@IsOptional and a missing value silently rode through to a DB 500.
  it('rejects an element missing the required period_number (R39-04)', async () => {
    const { period_number: _omit, ...bad } = validEntry();
    void _omit;
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element missing the required class_section_id (R39-04)', async () => {
    const { class_section_id: _omit, ...bad } = validEntry();
    void _omit;
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  // subject_id backs a NOT-NULL @db.Uuid column with no default. Omitting it
  // used to ride through @IsOptional and blow up as a Prisma NOT-NULL 500;
  // it must now 400 at the pipe. Fails against the pre-fix DTO.
  it('rejects an element missing the required subject_id (R39-04)', async () => {
    const { subject_id: _omit, ...bad } = validEntry();
    void _omit;
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with a non-integer period_number (R39-04)', async () => {
    const bad = { ...validEntry(), period_number: 1.5 };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with period_number below 1 (R39-04)', async () => {
    const bad = { ...validEntry(), period_number: 0 };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  // room backs a String? @db.VarChar(100) column. Without @MaxLength(100) an
  // over-length venue name rode through to Postgres and raised 22001 (value too
  // long) -> 500 instead of a clean 400. These assertions fail against the
  // pre-fix DTO.
  it('rejects an element with a room name longer than 100 chars', async () => {
    const bad = { ...validEntry(), room: 'x'.repeat(101) };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('accepts an element with a room name exactly at the 100-char cap', async () => {
    const ok = { ...validEntry(), room: 'y'.repeat(100) };
    const result = await pipe.transform([ok], meta);
    expect(result).toHaveLength(1);
    expect(result[0].room).toHaveLength(100);
  });
});
