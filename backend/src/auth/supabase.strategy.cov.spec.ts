import { UnauthorizedException } from '@nestjs/common';
import { SupabaseStrategy } from './supabase.strategy';

describe('SupabaseStrategy bearer header gate', () => {
  const previous = process.env.SUPABASE_URL;
  beforeAll(() => {
    process.env.SUPABASE_URL = 'https://example.test/';
  });
  afterAll(() => {
    if (previous === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous;
  });

  const strategy = () => new SupabaseStrategy({} as never);

  it('rejects a string payload that is not the request bearer', async () => {
    await expect(
      strategy().validate(
        { headers: { authorization: 'Bearer other' } } as never,
        'token-a',
      ),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      strategy().validate({ headers: {} } as never, 'token-a'),
    ).rejects.toThrow('Bearer authorization header required');
  });
});
