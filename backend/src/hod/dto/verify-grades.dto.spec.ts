import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { VerifyGradesDto } from './verify-grades.dto';

// R14-06: gradeIds drives a single `id IN (...)` updateMany; the IN-list is
// bounded 1..500 so a caller cannot force a multi-megabyte query plan.
describe('VerifyGradesDto gradeIds bounds (R14-06)', () => {
  const makeIds = (n: number) =>
    Array.from({ length: n }, (_unused, i) => `grade-${i}`);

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
});
