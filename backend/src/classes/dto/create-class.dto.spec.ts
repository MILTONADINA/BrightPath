import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateClassDto } from './create-class.dto';

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('CreateClassDto', () => {
  const base = {
    name: 'Grade 5 Blue',
    organization_id: UUID,
    academic_year_id: UUID,
    grade_level_id: UUID,
  };

  it('validates a valid DTO', async () => {
    const dto = plainToInstance(CreateClassDto, base);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts a name of exactly 100 characters (matches classes.name VarChar(100))', async () => {
    const dto = plainToInstance(CreateClassDto, {
      ...base,
      name: 'a'.repeat(100),
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a name of 101 characters before it reaches Postgres', async () => {
    const dto = plainToInstance(CreateClassDto, {
      ...base,
      name: 'a'.repeat(101),
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });

  it('rejects an empty name', async () => {
    const dto = plainToInstance(CreateClassDto, { ...base, name: '' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects a non-uuid organization_id', async () => {
    const dto = plainToInstance(CreateClassDto, {
      ...base,
      organization_id: 'not-a-uuid',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
