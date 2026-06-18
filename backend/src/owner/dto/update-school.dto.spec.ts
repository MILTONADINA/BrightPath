import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateSchoolDto } from './update-school.dto';

// R-input-validation: this partial-update DTO previously declared every field
// as a bare @IsString, mirroring CreateSchoolDto. email is now @IsEmail and the
// free-text fields are bounded to the underlying VarChar columns (name/email
// 255, phone/type 50, address text capped at 2000). All fields stay optional.
describe('UpdateSchoolDto', () => {
  it('passes with a full well-formed payload', async () => {
    const dto = plainToInstance(UpdateSchoolDto, {
      name: 'BrightPath Academy',
      email: 'admin@brightpath.school',
      phone: '+254712345678',
      address: '123 Education Ave',
      type: 'secondary',
      is_active: true,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('passes with an empty (no-op) update', async () => {
    const dto = plainToInstance(UpdateSchoolDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a malformed email', async () => {
    const dto = plainToInstance(UpdateSchoolDto, { email: 'not-an-email' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'email')).toBeDefined();
  });

  it('rejects an over-long email (>255 chars)', async () => {
    const local = 'x'.repeat(250);
    const dto = plainToInstance(UpdateSchoolDto, { email: `${local}@a.io` });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'email')).toBeDefined();
  });

  it('rejects an over-long name (>255 chars)', async () => {
    const dto = plainToInstance(UpdateSchoolDto, { name: 'x'.repeat(256) });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects an over-long address (>2000 chars)', async () => {
    const dto = plainToInstance(UpdateSchoolDto, {
      address: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'address')).toBeDefined();
  });

  it('rejects an over-long phone (>50 chars)', async () => {
    const dto = plainToInstance(UpdateSchoolDto, { phone: 'x'.repeat(51) });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'phone')).toBeDefined();
  });

  it('rejects an over-long type (>50 chars)', async () => {
    const dto = plainToInstance(UpdateSchoolDto, { type: 'x'.repeat(51) });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'type')).toBeDefined();
  });
});
