import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateStaffDto } from './create-staff.dto';

// The Add-Staff form labels phone "Optional" and its zod schema makes it
// optional. The DTO must agree: a blank/omitted phone PASSES, but a present
// phone is still bounded to MaxLength(20) and must be a string.
const base = (overrides: Record<string, unknown> = {}) => ({
  fullName: 'Jane Doe',
  email: 'jane.doe@school.edu',
  phone: '+254712345678',
  hireDate: '2025-01-15',
  ...overrides,
});

describe('CreateStaffDto', () => {
  it('validates a well-formed DTO with a phone', async () => {
    const dto = plainToInstance(CreateStaffDto, base());
    expect(await validate(dto)).toHaveLength(0);
  });

  // ===================== phone is optional (matches the UI) =====================
  it('passes when phone is omitted entirely', async () => {
    const payload = base();
    delete (payload as Record<string, unknown>).phone;
    const dto = plainToInstance(CreateStaffDto, payload);
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'phone')).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('passes when phone is undefined (portal sends undefined when blank)', async () => {
    const dto = plainToInstance(CreateStaffDto, base({ phone: undefined }));
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'phone')).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('still bounds a present phone to MaxLength(20)', async () => {
    const dto = plainToInstance(
      CreateStaffDto,
      base({ phone: '0'.repeat(21) }),
    );
    const errors = await validate(dto);
    const phoneError = errors.find((e) => e.property === 'phone');
    expect(phoneError).toBeDefined();
    expect(phoneError?.constraints).toHaveProperty('maxLength');
  });

  it('accepts a present phone at the 20-char boundary', async () => {
    const dto = plainToInstance(
      CreateStaffDto,
      base({ phone: '0'.repeat(20) }),
    );
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'phone')).toBeUndefined();
  });

  it('rejects a non-string phone when present', async () => {
    const dto = plainToInstance(CreateStaffDto, base({ phone: 12345 }));
    const errors = await validate(dto);
    const phoneError = errors.find((e) => e.property === 'phone');
    expect(phoneError).toBeDefined();
    expect(phoneError?.constraints).toHaveProperty('isString');
  });

  // ===================== required fields stay required =====================
  it('rejects a missing email', async () => {
    const payload = base();
    delete (payload as Record<string, unknown>).email;
    const dto = plainToInstance(CreateStaffDto, payload);
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'email')).toBeDefined();
  });

  it('rejects a missing fullName', async () => {
    const payload = base();
    delete (payload as Record<string, unknown>).fullName;
    const dto = plainToInstance(CreateStaffDto, payload);
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'fullName')).toBeDefined();
  });
});
