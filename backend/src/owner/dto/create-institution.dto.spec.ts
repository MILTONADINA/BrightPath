import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInstitutionDto } from './create-institution.dto';

// R-input-validation: name and slug are written to tenants.name/slug
// VarChar(255) and were previously unbounded @IsString. They are now bounded
// with @MaxLength(255).
describe('CreateInstitutionDto', () => {
  const base = {
    name: 'BrightPath University',
    admin_email: 'admin@brightpath.edu',
    admin_name: 'Jane Admin',
  };

  it('passes with a valid payload', async () => {
    const dto = plainToInstance(CreateInstitutionDto, {
      ...base,
      slug: 'brightpath-university',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an over-long name (>255 chars)', async () => {
    const dto = plainToInstance(CreateInstitutionDto, {
      ...base,
      name: 'x'.repeat(256),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects an over-long slug (>255 chars)', async () => {
    const dto = plainToInstance(CreateInstitutionDto, {
      ...base,
      slug: 'x'.repeat(256),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'slug')).toBeDefined();
  });

  it('accepts an omitted (optional) slug', async () => {
    const dto = plainToInstance(CreateInstitutionDto, { ...base });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a malformed admin email', async () => {
    const dto = plainToInstance(CreateInstitutionDto, {
      ...base,
      admin_email: 'not-an-email',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'admin_email')).toBeDefined();
  });
});
