import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { DepartmentsCreateDepartmentDto } from './create-department.dto';

/**
 * Regression guard: budget_allocated shipped with a bare `@IsNumber()` and no
 * bounds, so a negative / absurdly large / sub-cent budget flowed straight into
 * the departments ledger. It must now be bounded (0 .. 1,000,000,000, max 2
 * decimal places), mirroring finance/dto/create-payment.dto.ts.
 */
describe('DepartmentsCreateDepartmentDto.budget_allocated bounds', () => {
  async function hasError(value: unknown) {
    const dto = plainToInstance(DepartmentsCreateDepartmentDto, {
      name: 'Sciences',
      budget_allocated: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'budget_allocated');
  }

  it('rejects a negative budget_allocated', async () => {
    expect(await hasError(-1)).toBe(true);
  });

  it('rejects a budget_allocated above the 1B cap', async () => {
    expect(await hasError(1_000_000_001)).toBe(true);
  });

  it('rejects 3-decimal-place precision', async () => {
    expect(await hasError(100.123)).toBe(true);
  });

  it('accepts a valid 2dp budget_allocated', async () => {
    expect(await hasError(250000.5)).toBe(false);
  });

  it('accepts an omitted (optional) budget_allocated', async () => {
    const dto = plainToInstance(DepartmentsCreateDepartmentDto, {
      name: 'Arts',
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});
