import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateOrgSchoolDto } from './update-org-school.dto';

describe('UpdateOrgSchoolDto', () => {
  it('accepts a valid partial update', async () => {
    const dto = plainToInstance(UpdateOrgSchoolDto, {
      name: 'Bright Academy',
      city: 'Nairobi',
      email: 'info@bright.test',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  // An admin who clears the email field sends email:''. @IsOptional only skips
  // null/undefined, so without @ValidateIf(o => o.email !== '') this would reach
  // @IsEmail('') and 400 the whole save. Guard: empty string must validate clean.
  it('treats an empty-string email as absent (no @IsEmail 400)', async () => {
    const dto = plainToInstance(UpdateOrgSchoolDto, { name: 'x', email: '' });
    const err = (await validate(dto)).find((e) => e.property === 'email');
    expect(err).toBeUndefined();
  });

  it('still rejects a non-empty malformed email', async () => {
    const dto = plainToInstance(UpdateOrgSchoolDto, { email: 'not-an-email' });
    const err = (await validate(dto)).find((e) => e.property === 'email');
    expect(err?.constraints).toHaveProperty('isEmail');
  });

  it('rejects an over-length name', async () => {
    const dto = plainToInstance(UpdateOrgSchoolDto, { name: 'a'.repeat(256) });
    const err = (await validate(dto)).find((e) => e.property === 'name');
    expect(err?.constraints).toHaveProperty('maxLength');
  });
});
