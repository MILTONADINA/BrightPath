import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInvitationDto } from './create-invitation.dto';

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
});
