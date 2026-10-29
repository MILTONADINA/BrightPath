import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffWebSessionService } from './bff-web-session.service';
import { double } from '../../test/support/test-double';

const origin = 'https://portal.brightpath.example';
const now = Date.parse('2026-09-29T12:00:00Z');
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 5),
    encryptionKey: Buffer.alloc(32, 6),
  },
]);
const policy = new BffHttpPolicy(origin, 86400, crypto);
const principal = {
  sub: userId,
  userId,
  email: 'teacher@school.example',
  role: 'authenticated',
  tenant_id: tenantId,
  mustChangePassword: false,
  sessionId: 'provider-session-canary',
  exp: Math.floor(now / 1000) + 3600,
  appMetadata: { secret: 'metadata-canary' },
};
const binding = {
  sessionId: '10000000-0000-4000-8000-000000000001',
  userId,
  tenantId,
  scope: 'tenant' as const,
  generation: 0,
};
const lifetimes = {
  idleExpiresAt: new Date(now + 600000),
  absoluteExpiresAt: new Date(now + 3600000),
};
const confirmedAt = new Date('2026-09-01T08:00:00.000Z');

function requestWith(
  method: string,
  headers: Record<string, string>,
): { headers: Record<string, string>; rawHeaders: string[]; method: string } {
  const lower: Record<string, string> = {};
  const raw: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    lower[name.toLowerCase()] = value;
    raw.push(name, value);
  }
  return { headers: lower, rawHeaders: raw, method };
}
const browser = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const response = () => ({ set: jest.fn(), append: jest.fn() });

describe('BFF web session service transitions', () => {
  const lifecycle = {
    passwordLogin: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
    emailConfirmedAt: jest.fn(),
  };
  const store = { revoke: jest.fn() };
  const authenticator = { authenticateWithMaterial: jest.fn() };
  const runtime = double<BffWebSessionRuntime>({
    components: { policy, store, lifecycle, authenticator },
  });
  const service = new BffWebSessionService(runtime, () => now);
  const handle = crypto.createHandle().handle;
  const loginHeaders = { ...browser, 'Content-Type': 'application/json' };
  const cookieHeaders = (h = handle) => ({
    ...browser,
    Cookie: `${BFF_COOKIE}=${h}`,
    'X-BP-CSRF': policy.csrfToken(h),
  });

  beforeEach(() => {
    jest.resetAllMocks();
    lifecycle.passwordLogin.mockResolvedValue({
      handle,
      binding,
      principal,
      emailConfirmedAt: confirmedAt,
      ...lifetimes,
    });
    lifecycle.refresh.mockResolvedValue({
      handle,
      binding: { ...binding, generation: 1 },
      principal,
      emailConfirmedAt: null,
      ...lifetimes,
    });
    lifecycle.logout.mockResolvedValue(undefined);
    lifecycle.emailConfirmedAt.mockResolvedValue(confirmedAt);
    store.revoke.mockResolvedValue(true);
    authenticator.authenticateWithMaterial.mockResolvedValue({
      principal,
      material: {
        binding,
        credentials: {
          accessToken: 'access-canary',
          refreshToken: 'refresh-canary',
        },
        ...lifetimes,
      },
    });
  });

  it('answers 503 on every route while the runtime is disabled, with no-store headers', async () => {
    const disabled = new BffWebSessionService(BffWebSessionRuntime.disabled());
    const res = response();
    const req = requestWith('POST', loginHeaders);
    await expect(
      disabled.login(req, res, { email: 'a@b.c', password: 'p' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(disabled.current(req, res)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(() => disabled.csrf(req, res)).toThrow(ServiceUnavailableException);
    await expect(disabled.refresh(req, res)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(disabled.logout(req, res)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Cache-Control': 'private, no-store' }),
    );
    expect(res.append).not.toHaveBeenCalled();
  });

  it('issues the cookie, CSRF and safe projection on password login', async () => {
    const res = response();
    const body = await service.login(requestWith('POST', loginHeaders), res, {
      email: 'teacher@school.example',
      password: 'correct horse',
    });
    expect(lifecycle.passwordLogin).toHaveBeenCalledWith(
      'teacher@school.example',
      'correct horse',
    );
    expect(body.principal).toEqual({
      userId,
      email: 'teacher@school.example',
      tenantId,
      scope: 'tenant',
      mustChangePassword: false,
      emailConfirmedAt: confirmedAt.toISOString(),
    });
    expect(body.csrfToken).toBe(policy.csrfToken(handle));
    expect(res.append).toHaveBeenCalledTimes(1);
    const cookie = res.append.mock.calls[0][1] as string;
    expect(cookie).toContain(
      `${BFF_COOKIE}=${handle}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600;`,
    );
    expect(store.revoke).not.toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toMatch(/canary/);
  });

  it('replaces a presented old cookie only after the new session exists', async () => {
    const old = crypto.createHandle().handle;
    const res = response();
    store.revoke.mockRejectedValue(new Error('cleanup outage'));
    await service.login(
      requestWith('POST', { ...loginHeaders, Cookie: `${BFF_COOKIE}=${old}` }),
      res,
      { email: 'teacher@school.example', password: 'pw' },
    );
    expect(store.revoke).toHaveBeenCalledWith(old);
    expect(store.revoke.mock.invocationCallOrder[0]).toBeGreaterThan(
      lifecycle.passwordLogin.mock.invocationCallOrder[0],
    );
    expect(res.append).toHaveBeenCalledTimes(1);
  });

  it('tolerates an unparseable cookie on login but never uses it', async () => {
    const res = response();
    await service.login(
      requestWith('POST', {
        ...loginHeaders,
        Cookie: `${BFF_COOKIE}=retired.key`,
      }),
      res,
      { email: 'teacher@school.example', password: 'pw' },
    );
    expect(store.revoke).not.toHaveBeenCalled();
    expect(res.append).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Authorization', { Authorization: 'Bearer native-canary' }],
    ['wrong origin', { Origin: 'https://evil.example' }],
    ['missing origin', { Origin: '' }],
    ['cross-site metadata', { 'Sec-Fetch-Site': 'cross-site' }],
    ['navigation destination', { 'Sec-Fetch-Dest': 'document' }],
    [
      'form content type',
      { 'Content-Type': 'application/x-www-form-urlencoded' },
    ],
  ] as Array<[string, Record<string, string>]>)(
    'refuses login with %s before identity or provider work',
    async (_name, override) => {
      const headers = { ...loginHeaders, ...override };
      if (override.Origin === '')
        delete (headers as Record<string, string>).Origin;
      await expect(
        service.login(requestWith('POST', headers), response(), {
          email: 'teacher@school.example',
          password: 'pw',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(lifecycle.passwordLogin).not.toHaveBeenCalled();
    },
  );

  it('does not issue a cookie when login is denied', async () => {
    lifecycle.passwordLogin.mockRejectedValue(
      new UnauthorizedException('Authentication failed'),
    );
    const res = response();
    await expect(
      service.login(requestWith('POST', loginHeaders), res, {
        email: 'nobody@school.example',
        password: 'pw',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(res.append).not.toHaveBeenCalled();
  });

  it('returns the live principal for a valid cookie read without a CSRF header', async () => {
    const res = response();
    const req = requestWith('GET', {
      ...browser,
      Cookie: `${BFF_COOKIE}=${handle}`,
    });
    const body = await service.current(req, res);
    expect(authenticator.authenticateWithMaterial).toHaveBeenCalledWith(handle);
    expect(lifecycle.emailConfirmedAt).toHaveBeenCalledWith(userId);
    expect(body.principal.emailConfirmedAt).toBe(confirmedAt.toISOString());
    lifecycle.emailConfirmedAt.mockResolvedValue(null);
    const unconfirmed = await service.current(req, response());
    expect(unconfirmed.principal.emailConfirmedAt).toBeNull();
    expect(body.csrfToken).toBe(policy.csrfToken(handle));
    expect(body.expiresAt).toBe(lifetimes.absoluteExpiresAt.toISOString());
    expect(res.append).not.toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toMatch(/canary/);
  });

  it('requires a cookie for current and refuses a Bearer-only read', async () => {
    await expect(
      service.current(requestWith('GET', browser), response()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      service.current(
        requestWith('GET', {
          ...browser,
          Cookie: `${BFF_COOKIE}=${handle}`,
          Authorization: 'Bearer x',
        }),
        response(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
  });

  it('serves the CSRF probe from the cookie alone, never touching storage', () => {
    const body = service.csrf(
      requestWith('GET', { ...browser, Cookie: `${BFF_COOKIE}=${handle}` }),
      response(),
    );
    expect(body).toEqual({ csrfToken: policy.csrfToken(handle) });
    expect(authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
    expect(() => service.csrf(requestWith('GET', browser), response())).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      service.csrf(
        requestWith('GET', {
          ...browser,
          Cookie: `${BFF_COOKIE}=${handle}`,
          'Sec-Fetch-Site': 'cross-site',
        }),
        response(),
      ),
    ).toThrow(ForbiddenException);
  });

  it('requires a cookie to refresh', async () => {
    await expect(
      service.refresh(requestWith('POST', browser), response()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(lifecycle.refresh).not.toHaveBeenCalled();
  });

  it('refreshes through the explicit transition and rotates the cookie', async () => {
    const res = response();
    const body = await service.refresh(
      requestWith('POST', cookieHeaders()),
      res,
    );
    expect(lifecycle.refresh).toHaveBeenCalledWith(handle);
    expect(authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
    expect(lifecycle.emailConfirmedAt).not.toHaveBeenCalled();
    expect(body.principal.emailConfirmedAt).toBeNull();
    expect(body.csrfToken).toBe(policy.csrfToken(handle));
    expect(res.append).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining(`${BFF_COOKIE}=${handle};`),
    );
  });

  it.each([
    ['stale CSRF', { 'X-BP-CSRF': 'A'.repeat(43) }],
    ['missing CSRF', { 'X-BP-CSRF': '' }],
    ['wrong origin', { Origin: 'https://evil.example' }],
    ['mixed credentials', { Authorization: 'Bearer native-canary' }],
  ] as Array<[string, Record<string, string>]>)(
    'refuses refresh with %s before any claim',
    async (_name, override) => {
      const headers = { ...cookieHeaders(), ...override };
      if (override['X-BP-CSRF'] === '')
        delete (headers as Record<string, string>)['X-BP-CSRF'];
      await expect(
        service.refresh(requestWith('POST', headers), response()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(lifecycle.refresh).not.toHaveBeenCalled();
    },
  );

  it('never clears the cookie on a failed refresh: a losing concurrent refresh must not evict the winner', async () => {
    for (const failure of [
      new UnauthorizedException('Authentication failed'),
      new ServiceUnavailableException('down'),
    ]) {
      lifecycle.refresh.mockRejectedValue(failure);
      const res = response();
      await expect(
        service.refresh(requestWith('POST', cookieHeaders()), res),
      ).rejects.toBe(failure);
      expect(res.append).not.toHaveBeenCalled();
    }
  });

  it('logs out through the revocation locator with mandatory CSRF and clears the cookie', async () => {
    const res = response();
    await service.logout(
      requestWith('POST', {
        ...cookieHeaders(),
        'Content-Type': 'application/json',
      }),
      res,
    );
    expect(lifecycle.logout).toHaveBeenCalledWith(handle);
    expect(res.append).toHaveBeenCalledWith('Set-Cookie', policy.clearCookie());
  });

  it('refuses logout without the session-bound CSRF value', async () => {
    await expect(
      service.logout(
        requestWith('POST', {
          ...browser,
          'Content-Type': 'application/json',
          Cookie: `${BFF_COOKIE}=${handle}`,
        }),
        response(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(lifecycle.logout).not.toHaveBeenCalled();
  });

  it('logs out idempotently with no or an unparseable cookie, without effects', async () => {
    for (const cookie of [undefined, `${BFF_COOKIE}=retired.key`]) {
      const res = response();
      const headers: Record<string, string> = {
        ...browser,
        'Content-Type': 'application/json',
      };
      if (cookie) headers.Cookie = cookie;
      await service.logout(requestWith('POST', headers), res);
      expect(res.append).toHaveBeenCalledWith(
        'Set-Cookie',
        policy.clearCookie(),
      );
    }
    expect(lifecycle.logout).not.toHaveBeenCalled();
  });

  it('refuses a cross-site logout even without a cookie', async () => {
    await expect(
      service.logout(
        requestWith('POST', {
          ...browser,
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
        }),
        response(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
