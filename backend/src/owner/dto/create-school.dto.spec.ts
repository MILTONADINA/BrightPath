import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateSchoolDto } from './create-school.dto';

describe('CreateSchoolDto', () => {
  it('passes with a valid name + well-formed email', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      email: 'admin@brightpath.school',
      phone: '+254712345678',
      address: '123 Education Ave',
      type: 'secondary',
      level: 'secondary',
      city: 'Nairobi',
      country: 'KE',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('requires a name', async () => {
    const dto = plainToInstance(CreateSchoolDto, {});
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  // R-input-validation: email was previously a bare @IsString, so malformed
  // addresses persisted. It is now @IsEmail.
  it('rejects a malformed email', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      email: 'not-an-email',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'email')).toBeDefined();
  });

  it('accepts an omitted (optional) email', async () => {
    const dto = plainToInstance(CreateSchoolDto, { name: 'No Email School' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an over-long name (>255 chars)', async () => {
    const dto = plainToInstance(CreateSchoolDto, { name: 'x'.repeat(256) });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects an over-long address (>2000 chars)', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      address: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'address')).toBeDefined();
  });

  it('rejects an over-long phone (>50 chars)', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      phone: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'phone')).toBeDefined();
  });

  it('rejects an over-long type (>50 chars)', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      type: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'type')).toBeDefined();
  });

  it('rejects a non-canonical country identifier', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'BrightPath Academy',
      country: 'Kenya',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'country')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateSchoolDto()).not.toThrow();
  });
});
