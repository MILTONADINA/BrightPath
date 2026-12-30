import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateStaffDto } from './create-staff.dto';
import {
  type ActiveReleaseProfile,
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_CORE_FIELDS,
  STAFF_ACCOUNT_DATA_CLASS,
} from '../staff-v1-data-class.helper';

// The Add-Staff form labels phone "Optional" and its zod schema makes it
// optional. The DTO must agree: a blank/omitted phone PASSES, but a present
// phone is still bounded to MaxLength(20) and must be a string.
const base = (overrides: Record<string, unknown> = {}) => ({
  fullName: 'Jane Doe',
  email: 'jane.doe@school.edu',
  role: 'teacher',
  phone: '+254712345678',
  hireDate: '2025-01-15',
  ...overrides,
});

// Feature 17 FR-017: under the fail-closed V1 floor these fields are rejected
// (covered by the FR-017 specs). This spec checks the create-DTO format rules
// under a signed profile whose staff_account row admits them.
beforeAll(() => {
  bindStaffV1ProfileSource(
    () =>
      ({
        signed: true,
        dataClasses: [
          {
            data_class: STAFF_ACCOUNT_DATA_CLASS,
            admitted_fields: [
              ...STAFF_ACCOUNT_CORE_FIELDS,
              'personal_phone',
              'employment_terms',
            ],
          },
        ],
      }) as ActiveReleaseProfile,
  );
});
afterAll(() => bindStaffV1ProfileSource(null));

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

  it('rejects a missing role', async () => {
    const payload = base();
    delete (payload as Record<string, unknown>).role;
    const dto = plainToInstance(CreateStaffDto, payload);
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'role')).toBeDefined();
  });

  it('rejects a role outside the canonical application-role list', async () => {
    const dto = plainToInstance(
      CreateStaffDto,
      base({ role: 'generic_staff' }),
    );
    const errors = await validate(dto);
    const roleError = errors.find((e) => e.property === 'role');
    expect(roleError?.constraints).toHaveProperty('isIn');
  });

  it.each(['student', 'parent', 'owner', 'platform_admin'])(
    'rejects the non-staff role %s',
    async (role) => {
      const dto = plainToInstance(CreateStaffDto, base({ role }));
      const errors = await validate(dto);
      expect(
        errors.find((error) => error.property === 'role')?.constraints,
      ).toHaveProperty('isIn');
    },
  );

  it.each(['principal', 'admin', 'school_admin', 'teacher', 'nurse'])(
    'accepts the staff role %s',
    async (role) => {
      const dto = plainToInstance(CreateStaffDto, base({ role }));
      expect(await validate(dto)).toHaveLength(0);
    },
  );

  it('accepts an explicit organization UUID', async () => {
    const dto = plainToInstance(
      CreateStaffDto,
      base({ organizationId: '7bf85b91-fad5-4d62-96fc-ad82b8eea0c3' }),
    );
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a malformed organization id', async () => {
    const dto = plainToInstance(
      CreateStaffDto,
      base({ organizationId: 'not-a-uuid' }),
    );
    const errors = await validate(dto);
    expect(
      errors.find((error) => error.property === 'organizationId')?.constraints,
    ).toHaveProperty('isUuid');
  });
});
