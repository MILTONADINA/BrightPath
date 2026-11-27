import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EnableMfaDto } from './security.dto';

describe('EnableMfaDto W010 provider boundary', () => {
  it.each(['sms', 'email'])(
    'rejects unsupported %s enrollment',
    async (method) => {
      const errors = await validate(plainToInstance(EnableMfaDto, { method }));

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0]?.constraints).toEqual(
        expect.objectContaining({ isIn: expect.any(String) }),
      );
    },
  );

  it('preserves authenticator-app enrollment', async () => {
    const errors = await validate(
      plainToInstance(EnableMfaDto, { method: 'totp' }),
    );

    expect(errors).toHaveLength(0);
  });
});
