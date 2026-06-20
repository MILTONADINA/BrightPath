import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateClassDto } from './update-class.dto';

describe('UpdateClassDto', () => {
  it('validates an empty (all-optional) DTO', async () => {
    const dto = plainToInstance(UpdateClassDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts a name of exactly 100 characters (matches classes.name VarChar(100))', async () => {
    const dto = plainToInstance(UpdateClassDto, { name: 'a'.repeat(100) });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a name of 101 characters before it reaches Postgres', async () => {
    const dto = plainToInstance(UpdateClassDto, { name: 'a'.repeat(101) });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });
});
