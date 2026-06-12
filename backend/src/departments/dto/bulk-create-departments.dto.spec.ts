import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  BulkCreateDepartmentsDto,
  BulkDepartmentItemDto,
} from './bulk-create-departments.dto';

describe('BulkCreateDepartmentsDto', () => {
  it('builds nested BulkDepartmentItemDto instances via the @Type factory', async () => {
    const dto = plainToInstance(BulkCreateDepartmentsDto, {
      departments: [
        { name: 'Maths', code: 'MTH', is_active: true },
        { name: 'Science' },
      ],
    });
    expect(dto.departments).toHaveLength(2);
    expect(dto.departments[0]).toBeInstanceOf(BulkDepartmentItemDto);
    expect(dto.departments[1]).toBeInstanceOf(BulkDepartmentItemDto);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an empty departments array', async () => {
    const dto = plainToInstance(BulkCreateDepartmentsDto, { departments: [] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'departments')).toBe(true);
  });

  it('rejects a nested item with a non-string name', async () => {
    const dto = plainToInstance(BulkCreateDepartmentsDto, {
      departments: [{ name: 123 }],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'departments')).toBe(true);
  });

  it('rejects a nested item with a non-uuid head_of_department_id', async () => {
    const dto = plainToInstance(BulkCreateDepartmentsDto, {
      departments: [{ name: 'Arts', head_of_department_id: 'not-a-uuid' }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  describe('budget_allocated bounds (unbounded-numeric finding)', () => {
    async function hasError(value: unknown) {
      const dto = plainToInstance(BulkCreateDepartmentsDto, {
        departments: [{ name: 'Arts', budget_allocated: value }],
      });
      return (await validate(dto)).length > 0;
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
  });
});
