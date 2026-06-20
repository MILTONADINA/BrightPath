import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { VerifyGradesDto } from './verify-grades.dto';

// R14-06: gradeIds drives a single `id IN (...)` updateMany; the IN-list is
// bounded 1..500 so a caller cannot force a multi-megabyte query plan. Each id
// maps to the grades.id @db.Uuid column, so elements must be valid UUIDs —
// @IsUUID rejects malformed ids at the boundary (400) instead of letting
// Postgres 22P02 (Prisma P2023) 500 inside updateMany/count.
describe('VerifyGradesDto gradeIds bounds (R14-06)', () => {
  // Deterministic valid UUIDs: zero-padded counter in the last group.
  const makeIds = (n: number) =>
    Array.from(
      { length: n },
      (_unused, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`,
    );

  it('passes with a small valid id list', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: makeIds(3) });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an empty gradeIds array (ArrayMinSize)', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: [] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'gradeIds')).toBe(true);
  });

  it('rejects a gradeIds array above the 500 cap (ArrayMaxSize)', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: makeIds(501) });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'gradeIds')).toBe(true);
  });

  it('accepts a gradeIds array at the boundary (500)', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: makeIds(500) });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'gradeIds')).toBe(false);
  });

  it('rejects a non-string element', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: [123] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'gradeIds')).toBe(true);
  });

  it('rejects a non-uuid element (would 22P02/P2023 on the uuid column)', async () => {
    const dto = plainToInstance(VerifyGradesDto, { gradeIds: ['not-a-uuid'] });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'gradeIds');
    expect(err?.constraints).toHaveProperty('isUuid');
  });
});
