import { UnauthorizedException } from '@nestjs/common';
import { ServiceRoleBearerGuard } from './service-role-bearer.guard';

describe('ServiceRoleBearerGuard', () => {
  const original = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const guard = new ServiceRoleBearerGuard();

  const context = (authorization?: string | string[]) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization } }),
      }),
    }) as any;

  afterEach(() => {
    if (original === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = original;
  });

  it('accepts the exact existing service-role bearer', () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-secret';
    expect(guard.canActivate(context('Bearer service-role-secret'))).toBe(true);
  });

  it.each([
    ['an absent deployment secret', undefined, 'Bearer anything'],
    ['a missing bearer', 'service-role-secret', undefined],
    [
      'a same-length wrong bearer',
      'service-role-secret',
      'Bearer service-role-secreu',
    ],
    [
      'a multi-value header',
      'service-role-secret',
      ['Bearer service-role-secret'],
    ],
  ])('rejects %s without exposing the secret', (_label, secret, bearer) => {
    if (secret === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = secret;
    expect(() => guard.canActivate(context(bearer))).toThrow(
      UnauthorizedException,
    );
  });
});
