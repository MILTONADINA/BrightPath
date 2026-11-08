import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInvitationDto } from './create-invitation.dto';
import { INVITATION_EXPIRY_HOURS } from '../invitation-token.helper';

describe('CreateInvitationDto', () => {
  it('rejects metadata instead of accepting and silently dropping it', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      email: 'teacher@school.edu',
      role: 'org_admin',
      metadata: { key: 'value' },
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'metadata')).toBe(true);
  });

  it('accepts the documented minimal invitation shape', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      email: 'teacher@school.edu',
      role: 'org_admin',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a username-only invitation with no email', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      role: 'org_admin',
      username: 'john.doe',
      display_name: 'John Doe',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'email')).toBe(true);
  });

  it('rejects the removed fictional temporary-password field', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      email: 'teacher@school.edu',
      role: 'org_admin',
      temp_password: 'NotARealCredential1!',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'temp_password')).toBe(true);
  });

  it('still rejects a malformed email when one is provided', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      role: 'org_admin',
      email: 'not-an-email',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'email').length).toBeGreaterThan(
      0,
    );
  });

  it('rejects a username wider than the database column', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      email: 'owner@school.edu',
      role: 'owner',
      username: 'a'.repeat(101),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'username')).toBe(true);
  });

  it.each(['teacher', 'student', 'parent', 'platform_admin', 'vendor'])(
    'rejects %s because the custom lifecycle cannot provision its domain records',
    async (role) => {
      const dto = plainToInstance(CreateInvitationDto, {
        email: 'invitee@school.edu',
        role,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'role')).toBe(true);
    },
  );

  it('accepts the deprecated expires_in_hours at the fixed 72-hour window', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      email: 'teacher@school.edu',
      role: 'org_admin',
      expires_in_hours: 72,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });

  it('publishes 72 hours, derived from INVITATION_EXPIRY_HOURS, as the expires_in_hours default', () => {
    // 'swagger/apiModelProperties' is @nestjs/swagger's DECORATORS.API_MODEL_PROPERTIES.
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      CreateInvitationDto.prototype,
      'expires_in_hours',
    );
    expect(meta.default).toBe(INVITATION_EXPIRY_HOURS);
    expect(meta.default).toBe(72);
  });

  it('accepts a body that omits expires_in_hours and one built from the documented default', async () => {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      CreateInvitationDto.prototype,
      'expires_in_hours',
    );
    for (const body of [
      { email: 'teacher@school.edu', role: 'org_admin' },
      {
        email: 'teacher@school.edu',
        role: 'org_admin',
        expires_in_hours: meta.default,
      },
    ]) {
      const errors = await validate(plainToInstance(CreateInvitationDto, body));
      expect(errors).toHaveLength(0);
    }
  });

  it.each([168, 1, 720, 73, '72'])(
    'rejects expires_in_hours=%p because the invitation window is fixed at 72 hours',
    async (value) => {
      const dto = plainToInstance(CreateInvitationDto, {
        email: 'teacher@school.edu',
        role: 'org_admin',
        expires_in_hours: value,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'expires_in_hours')).toBe(true);
    },
  );
});
