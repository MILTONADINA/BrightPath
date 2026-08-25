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

  it('accepts an 89-character name that leaves room for the derived section suffix', async () => {
    const dto = plainToInstance(CreateClassDto, {
      ...base,
      name: 'a'.repeat(89),
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a 90-character name before the derived section write', async () => {
    const dto = plainToInstance(CreateClassDto, {
      ...base,
      name: 'a'.repeat(90),
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });

  it('accepts a 48-character code and rejects 49 before appending -A', async () => {
    const accepted = plainToInstance(CreateClassDto, {
      ...base,
      code: 'c'.repeat(48),
    });
    const rejected = plainToInstance(CreateClassDto, {
      ...base,
      code: 'c'.repeat(49),
    });
    expect(await validate(accepted)).toHaveLength(0);
    expect(
      (await validate(rejected)).find((error) => error.property === 'code')
        ?.constraints,
    ).toHaveProperty('maxLength');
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
