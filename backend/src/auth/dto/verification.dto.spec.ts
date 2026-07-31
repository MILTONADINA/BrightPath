import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  GenerateVerificationDto,
  ResendVerificationDto,
  VerifyVerificationDto,
} from './verification.dto';

describe('verification DTOs', () => {
  const base = { userId: 'signup-client-1', email: 'user@example.com' };
  const challengeId = '11111111-1111-4111-8111-111111111111';

  it('does not require a challenge id to generate the initial code', async () => {
    await expect(
      validate(plainToInstance(GenerateVerificationDto, base)),
    ).resolves.toHaveLength(0);
  });

  it.each([ResendVerificationDto, VerifyVerificationDto])(
    '%s requires an opaque challenge id',
    async (Dto) => {
      const errors = await validate(
        plainToInstance(Dto, {
          ...base,
          ...(Dto === VerifyVerificationDto ? { code: '123456' } : {}),
        }),
      );
      expect(errors.some((error) => error.property === 'challengeId')).toBe(
        true,
      );
    },
  );

  it('accepts a UUID challenge for verification', async () => {
    const dto = plainToInstance(VerifyVerificationDto, {
      ...base,
      challengeId,
      code: '123456',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
