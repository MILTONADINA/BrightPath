import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateRubricDto } from './update-rubric.dto';
import { CreateRubricDto } from './create-rubric.dto';

/**
 * Regression guard: UpdateRubricDto.max_points shipped with @Min(0) but NO
 * upper bound while the sibling CreateRubricDto bounded the SAME column at the
 * DECIMAL(10,2) maximum. PATCH /rubrics/:id was therefore an unguarded path to
 * a Postgres numeric overflow — a code prisma-error.mapper.ts does not map, so
 * http-exception.filter.ts left it at an opaque 500 rather than a field-level
 * 400. POST and PATCH must advertise (and enforce) the same contract.
 */
describe('UpdateRubricDto.max_points bound', () => {
  const COLUMN_MAX = 99999999.99; // grading_rubrics.max_points @db.Decimal(10,2)

  async function maxPointsErrors(value: unknown) {
    const dto = plainToInstance(UpdateRubricDto, { max_points: value });
    return (await validate(dto)).filter((e) => e.property === 'max_points');
  }

  it('rejects a value above the DECIMAL(10,2) column maximum', async () => {
    const errors = await maxPointsErrors(COLUMN_MAX + 0.01);
    expect(errors[0]?.constraints).toHaveProperty('max');
  });

  it('rejects a wildly out-of-range value', async () => {
    const errors = await maxPointsErrors(1e12);
    expect(errors[0]?.constraints).toHaveProperty('max');
  });

  it('accepts exactly the column maximum', async () => {
    expect(await maxPointsErrors(COLUMN_MAX)).toHaveLength(0);
  });

  it('still rejects a negative value', async () => {
    const errors = await maxPointsErrors(-1);
    expect(errors[0]?.constraints).toHaveProperty('min');
  });

  it('still treats max_points as optional', async () => {
    const dto = plainToInstance(UpdateRubricDto, { name: 'Essay rubric' });
    expect(await validate(dto)).toHaveLength(0);
  });

  // The whole point of the finding: PATCH must not be a laxer door than POST.
  it('agrees with CreateRubricDto on the upper bound', async () => {
    const overflow = COLUMN_MAX + 0.01;
    const createErrors = (
      await validate(
        plainToInstance(CreateRubricDto, {
          name: 'Essay rubric',
          max_points: overflow,
          criteria: [],
        }),
      )
    ).filter((e) => e.property === 'max_points');
    const updateErrors = await maxPointsErrors(overflow);
    expect(createErrors[0]?.constraints?.max).toBeDefined();
    expect(updateErrors[0]?.constraints?.max).toBeDefined();
  });
});
