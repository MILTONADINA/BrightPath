import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AcceptInvitationDto } from './accept-invitation.dto';

describe('AcceptInvitationDto', () => {
  it('accepts only the invitation token used to claim the authenticated user', async () => {
    const dto = plainToInstance(AcceptInvitationDto, {
      invitationToken: 'secure-token',
    });

    await expect(
      validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).resolves.toHaveLength(0);
  });

  it('rejects a caller-supplied userId instead of trusting it', async () => {
    const dto = plainToInstance(AcceptInvitationDto, {
      invitationToken: 'secure-token',
      userId: 'someone-else',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some(({ property }) => property === 'userId')).toBe(true);
  });

  it.each(['', 'x'.repeat(256)])('rejects an invalid token', async (token) => {
    const dto = plainToInstance(AcceptInvitationDto, {
      invitationToken: token,
    });

    await expect(validate(dto)).resolves.not.toHaveLength(0);
  });
});
