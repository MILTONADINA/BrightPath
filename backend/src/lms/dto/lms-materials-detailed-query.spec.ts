import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LmsMaterialsDetailedQueryDto } from './lms-materials-detailed.dto';

const parse = (q: Record<string, unknown>) =>
  plainToInstance(LmsMaterialsDetailedQueryDto, q);

describe('LmsMaterialsDetailedQueryDto', () => {
  it('defaults to the 100-row cap and coerces a query-string limit', () => {
    expect(parse({}).limit).toBe(100);
    expect(parse({ limit: '25' }).limit).toBe(25);
  });

  it('bounds limit to 1..100 and refuses non-numeric input', () => {
    for (const bad of ['0', '101', 'abc', '1.5']) {
      expect(
        validateSync(parse({ limit: bad })).some((e) => e.property === 'limit'),
      ).toBe(true);
    }
  });

  it('bounds the class filter and the cursor length', () => {
    expect(
      validateSync(parse({ classId: 'x'.repeat(65) })).some(
        (e) => e.property === 'classId',
      ),
    ).toBe(true);
    expect(
      validateSync(parse({ after: 'x'.repeat(2049) })).some(
        (e) => e.property === 'after',
      ),
    ).toBe(true);
    expect(
      validateSync(parse({ classId: 'abc', after: 'cursor' })),
    ).toHaveLength(0);
  });
});
