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
});
