import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BffGlobalIntakeGuard } from './bff-global-intake.guard';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffTransition } from './bff-transition.decorator';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { double } from '../../test/support/test-double';

/** INV-SEC-027: the AppModule binding of the reviewed intake to the runtime. */
describe('BffGlobalIntakeGuard', () => {
  const origin = 'https://portal.brightpath.example';
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 51),
      encryptionKey: Buffer.alloc(32, 53),
    },
  ]);
  const policy = new BffHttpPolicy(origin, 3600, crypto);
  const authenticate = jest.fn();
  const enabled = double<BffWebSessionRuntime>({
    components: { policy, authenticator: { authenticate } },
  });

  class Routes {
    ordinary(): void {}
    @BffTransition()
    transition(): void {}
  }

  function request(cookie: string, extra: Record<string, string> = {}) {
    const headers: Record<string, string> = {
      cookie,
      origin,
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      ...extra,
    };
    return {
      method: 'GET',
      headers,
      rawHeaders: Object.entries(headers).flat(),
    } as Record<string, unknown>;
  }
  function context(
    req: Record<string, unknown>,
    handler: () => void = Routes.prototype.ordinary,
  ) {
    const response = { set: jest.fn() };
    return {
      response,
      context: double<ExecutionContext>({
        switchToHttp: () => ({
          getRequest: () => req,
          getResponse: () => response,
        }),
        getHandler: () => handler,
        getClass: () => Routes,
      }),
    };
  }

  beforeEach(() => authenticate.mockReset());

  it('is inert while the runtime is disabled: cookies are ignored, never authenticated or refused', async () => {
    const guard = new BffGlobalIntakeGuard(
      BffWebSessionRuntime.disabled(),
      new Reflector(),
    );
    for (const cookie of [
      `${BFF_COOKIE}=${crypto.createHandle().handle}`,
      `${BFF_COOKIE}=not-a-handle`,
      `${BFF_COOKIE}=a; ${BFF_COOKIE}=b`,
    ]) {
      const req = request(cookie, { authorization: 'Bearer native-token' });
      const { context: ctx, response } = context(req);
      await expect(Promise.resolve(guard.canActivate(ctx))).resolves.toBe(true);
      expect(req.user).toBeUndefined();
      expect(hasValidatedBffPrincipal(req)).toBe(false);
      expect(response.set).not.toHaveBeenCalled();
    }
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('delegates to the reviewed intake when enabled and establishes the validated principal', async () => {
    const principal = { sub: 'cookie-user', tenant_id: 'tenant-a' };
    authenticate.mockResolvedValue(principal);
    const guard = new BffGlobalIntakeGuard(enabled, new Reflector());
    const handle = crypto.createHandle().handle;
    const req = request(`${BFF_COOKIE}=${handle}`);
    const { context: ctx, response } = context(req);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(authenticate).toHaveBeenCalledWith(handle);
    expect(req.user).toBe(principal);
    expect(hasValidatedBffPrincipal(req)).toBe(true);
    expect(response.set).toHaveBeenCalled();
  });

  it('refuses a malformed cookie or cookie-plus-Bearer when enabled', async () => {
    const guard = new BffGlobalIntakeGuard(enabled, new Reflector());
    for (const req of [
      request(`${BFF_COOKIE}=not-a-handle`),
      request(`${BFF_COOKIE}=${crypto.createHandle().handle}`, {
        authorization: 'Bearer native-token',
      }),
    ]) {
      await expect(
        Promise.resolve(guard.canActivate(context(req).context)),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(hasValidatedBffPrincipal(req)).toBe(false);
    }
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('leaves explicit transition routes to their own ceremony policy when enabled', async () => {
    const guard = new BffGlobalIntakeGuard(enabled, new Reflector());
    const req = request(`${BFF_COOKIE}=${crypto.createHandle().handle}`);
    const { context: ctx } = context(req, Routes.prototype.transition);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(authenticate).not.toHaveBeenCalled();
    expect(hasValidatedBffPrincipal(req)).toBe(false);
  });
});
