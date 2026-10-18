import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreatePrimaryHomeworkDto } from './create-primary-homework.dto';
import { CreateLmsAssignmentDto } from '../../lms/dto/create-lms-assignment.dto';

/**
 * Regression guard: max_points is written straight into
 * lms_assignments.max_score, which is DECIMAL(6,2) (baseline migration.sql:3856
 * / schema.prisma:3161) and so admits at most 9999.99. The DTO shipped
 * @Max(1000000), so a teacher entering 10000 passed validation and then hit a
 * Postgres numeric overflow — a code prisma-error.mapper.ts does not map, which
 * http-exception.filter.ts leaves at an opaque 500. The bound must match the
 * column and the sibling DTO on that same column.
 */
describe('CreatePrimaryHomeworkDto.max_points bound', () => {
  const COLUMN_MAX = 9999.99; // lms_assignments.max_score @db.Decimal(6,2)
  const UUID = '11111111-2222-4333-8444-555555555555';

  const base = {
    class_id: UUID,
    subject_id: UUID,
    title: 'Fractions worksheet 3',
  };

  async function maxPointsErrors(value: unknown) {
    const dto = plainToInstance(CreatePrimaryHomeworkDto, {
      ...base,
      max_points: value,
    });
    return (await validate(dto)).filter((e) => e.property === 'max_points');
  }

  it('rejects the first value the DECIMAL(6,2) column cannot hold', async () => {
    const errors = await maxPointsErrors(10000);
    expect(errors[0]?.constraints).toHaveProperty('max');
  });

  it('rejects the old @Max(1000000) ceiling itself', async () => {
    const errors = await maxPointsErrors(1000000);
    expect(errors[0]?.constraints).toHaveProperty('max');
  });

  it('accepts exactly the column maximum', async () => {
    expect(await maxPointsErrors(COLUMN_MAX)).toHaveLength(0);
  });

  it('accepts a normal value and still rejects a negative one', async () => {
    expect(await maxPointsErrors(20)).toHaveLength(0);
    expect((await maxPointsErrors(-1))[0]?.constraints).toHaveProperty('min');
  });

  it('still treats max_points as optional', async () => {
    const dto = plainToInstance(CreatePrimaryHomeworkDto, base);
    expect(await validate(dto)).toHaveLength(0);
  });

  // Both DTOs write lms_assignments.max_score — they must not disagree about
  // what the column can hold.
  it('agrees with CreateLmsAssignmentDto on the same column', async () => {
    const lmsErrors = (
      await validate(
        plainToInstance(CreateLmsAssignmentDto, {
          title: 'Fractions worksheet 3',
          description: 'Q1-Q10',
          max_score: 10000,
        }),
      )
    ).filter((e) => e.property === 'max_score');
    expect(lmsErrors[0]?.constraints?.max).toBeDefined();
    expect((await maxPointsErrors(10000))[0]?.constraints?.max).toBeDefined();
  });
});
