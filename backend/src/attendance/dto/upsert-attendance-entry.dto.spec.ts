import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import {
  UpsertAttendanceEntryDto,
  BulkAttendanceEntriesArrayPipe,
  MAX_BULK_ATTENDANCE_ENTRIES,
} from './upsert-attendance-entry.dto';

// R18-06: POST /attendance/entries/bulk took a top-level array body
// (`@Body() dtos: UpsertAttendanceEntryDto[]`) which the global ValidationPipe
// SKIPS, so element validation, whitelisting and a size cap were all absent.
// BulkAttendanceEntriesArrayPipe restores that contract. These tests fail
// against the pre-fix endpoint (no pipe => no validation, no cap).
describe('BulkAttendanceEntriesArrayPipe (R18-06)', () => {
  const pipe = new BulkAttendanceEntriesArrayPipe();
  const meta: ArgumentMetadata = { type: 'body', metatype: Array, data: '' };

  const validEntry = (): Record<string, unknown> => ({
    attendance_record_id: '11111111-1111-4111-8111-111111111111',
    student_id: '22222222-2222-4222-8222-222222222222',
    status: 'present',
  });

  it('accepts and transforms a valid array of entries', async () => {
    const result = await pipe.transform([validEntry()], meta);
    expect(result).toHaveLength(1);
    expect(result[0]).toBeInstanceOf(UpsertAttendanceEntryDto);
    expect(result[0].status).toBe('present');
  });

  it('rejects an element with a non-whitelisted extra field (mass-assignment)', async () => {
    const poisoned = { ...validEntry(), id: 'attacker-supplied-id' };
    await expect(pipe.transform([poisoned], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with an out-of-enum status', async () => {
    const bad = { ...validEntry(), status: 'teleported' };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects an element with a malformed (non-uuid) student_id', async () => {
    const bad = { ...validEntry(), student_id: 'not-a-uuid' };
    await expect(pipe.transform([bad], meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it(`rejects an array larger than ${MAX_BULK_ATTENDANCE_ENTRIES}`, async () => {
    const oversized = Array.from(
      { length: MAX_BULK_ATTENDANCE_ENTRIES + 1 },
      validEntry,
    );
    await expect(pipe.transform(oversized, meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it(`accepts an array exactly at the ${MAX_BULK_ATTENDANCE_ENTRIES} cap`, async () => {
    const atCap = Array.from(
      { length: MAX_BULK_ATTENDANCE_ENTRIES },
      validEntry,
    );
    const result = await pipe.transform(atCap, meta);
    expect(result).toHaveLength(MAX_BULK_ATTENDANCE_ENTRIES);
  });
});
