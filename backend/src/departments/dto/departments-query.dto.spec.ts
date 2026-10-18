import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DepartmentsQueryDto } from './departments-query.dto';

describe('DepartmentsQueryDto', () => {
  const schoolId = '11111111-1111-4111-8111-111111111111';

  it('accepts an optional school UUID and bounded exact name', () => {
    const dto = plainToInstance(DepartmentsQueryDto, {
      schoolId,
      name: 'Mathematics',
    });

    expect(validateSync(dto)).toHaveLength(0);
    expect(dto).toEqual({
      after: undefined,
      before: undefined,
      limit: 25,
      name: 'Mathematics',
      page: undefined,
      schoolId,
      sort: 'created_at:desc',
    });
  });

  it('allows both filters to be omitted', () => {
    const dto = plainToInstance(DepartmentsQueryDto, {});

    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.limit).toBe(25);
    expect(dto.sort).toBe('created_at:desc');
  });

  it('rejects malformed school IDs and empty or overlong names', () => {
    const malformedSchool = plainToInstance(DepartmentsQueryDto, {
      schoolId: 'school-1',
    });
    const emptyName = plainToInstance(DepartmentsQueryDto, { name: '' });
    const overlongName = plainToInstance(DepartmentsQueryDto, {
      name: 'x'.repeat(256),
    });

    expect(
      validateSync(malformedSchool).some((e) => e.property === 'schoolId'),
    ).toBe(true);
    expect(validateSync(emptyName).some((e) => e.property === 'name')).toBe(
      true,
    );
    expect(validateSync(overlongName).some((e) => e.property === 'name')).toBe(
      true,
    );
  });
});
