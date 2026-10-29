import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffTransition } from './bff-transition.decorator';
import { WEB_SESSION_REFUSED_CODE } from './web-session-refused.registry';
import { double } from '../../test/support/test-double';

/** INV-SEC-030: a cookie principal is refused on credential-planting routes before any read. */
describe('BffRequestIntakeGuard web-session refusal', () => {
  const origin = 'https://portal.brightpath.example';
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 61),
      encryptionKey: Buffer.alloc(32, 63),
    },
  ]);
  const policy = new BffHttpPolicy(origin, 3600, crypto);
  const authenticate = jest.fn();
  const guard = new BffRequestIntakeGuard(
    policy,
    { authenticate },
    new Reflector(),
  );
  const { handle } = crypto.createHandle();

  class Routes {
    ordinary(): void {}
    @BffTransition()
    transition(): void {}
  }

  function run(
    routePath: string | undefined,
    {
      method = 'POST',
      cookie = true,
      handler = Routes.prototype.ordinary,
    }: { method?: string; cookie?: boolean; handler?: () => void } = {},
  ) {
    const headers: Record<string, string> = {
      origin,
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      ...(cookie
        ? {
            cookie: `${BFF_COOKIE}=${handle}`,
            'x-bp-csrf': policy.csrfToken(handle),
          }
        : { authorization: 'Bearer native-token' }),
    };
    const request: Record<string, unknown> = {
      method,
      headers,
      rawHeaders: Object.entries(headers).flat(),
      route: routePath === undefined ? undefined : { path: routePath },
    };
    return {
      request,
      call: () =>
        guard.canActivate(
          double<ExecutionContext>({
            switchToHttp: () => ({
              getRequest: () => request,
              getResponse: () => ({ set: jest.fn() }),
            }),
            getHandler: () => handler,
            getClass: () => Routes,
          }),
        ),
    };
  }
  beforeEach(() => authenticate.mockReset());

  it.each([
    '/api/v1/auth/impersonation/start',
    '/api/v1/auth/passkeys/registration/options',
    '/api/v1/security/2fa/enable',
    '/api/v1/users/me/password-changed',
  ])(
    'denies the cookie principal on %s after validation and before any read',
    async (path) => {
      const { call, request } = run(path);
      const error = await call().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: WEB_SESSION_REFUSED_CODE,
      });
      expect(authenticate).not.toHaveBeenCalled();
      expect(request.user).toBeUndefined();
    },
  );

  it('still validates the request contract first: a missing CSRF value is the CSRF refusal', async () => {
    const { request, call } = run('/api/v1/security/2fa/enable');
    delete (request.headers as Record<string, string>)['x-bp-csrf'];
    request.rawHeaders = Object.entries(
      request.headers as Record<string, string>,
    ).flat();
    const error = await call().catch((e: unknown) => e);
    expect((error as ForbiddenException).getResponse()).not.toMatchObject({
      code: WEB_SESSION_REFUSED_CODE,
    });
  });

  it('leaves native Bearer requests, other methods, other routes and transitions alone', async () => {
    authenticate.mockResolvedValue({ userId: 'u1' });
    await expect(
      run('/api/v1/security/2fa/enable', { cookie: false }).call(),
    ).resolves.toBe(true);
    await expect(
      run('/api/v1/security/2fa/status', { method: 'GET' }).call(),
    ).resolves.toBe(true);
    await expect(run('/api/v1/security/2fa/verify').call()).resolves.toBe(true);
    await expect(run(undefined).call()).resolves.toBe(true);
    await expect(
      run('/api/v1/security/2fa/enable', {
        handler: Routes.prototype.transition,
      }).call(),
    ).resolves.toBe(true);
    expect(authenticate).toHaveBeenCalledTimes(3);
  });
});
