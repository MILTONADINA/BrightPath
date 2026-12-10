/**
 * Native session transport: bind and logout act only for a bearer principal
 * with a provider session and an unexpired token. Every other request gets the
 * one "Native session denied" refusal before the service is reached, and both
 * routes mark the response private.
 */
import { UnauthorizedException } from '@nestjs/common';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import { NativeSessionController } from './native-session.controller';

const USER = 'user-1';
const TENANT = 'tenant-a';
const PROVIDER_SESSION = 'provider-session-1';
const SCOPE = {
  userId: USER,
  tenantId: TENANT,
  providerSessionId: PROVIDER_SESSION,
};
const NOW_SECONDS = Math.floor(Date.now() / 1000);

function harness() {
  const sessions = {
    bind: jest.fn().mockResolvedValue({ bound: true }),
    logout: jest.fn().mockResolvedValue({ state: 'REVOKED' }),
  };
  const response = { set: jest.fn() };
  return {
    sessions,
    response,
    controller: new NativeSessionController(sessions as never),
  };
}

function request(
  user: Record<string, unknown> = {},
  headers: Record<string, string> = { authorization: 'Bearer access-token' },
) {
  return {
    headers,
    user: {
      sub: USER,
      tenant_id: TENANT,
      sessionId: PROVIDER_SESSION,
      exp: NOW_SECONDS + 3600,
      ...user,
    },
  };
}

async function denied(work: Promise<unknown>) {
  const refusal = await work.then(
    () => 'RESOLVED',
    (error: unknown) => error,
  );
  expect(refusal).toBeInstanceOf(UnauthorizedException);
  expect((refusal as UnauthorizedException).message).toBe(
    'Native session denied',
  );
}

describe('NativeSessionController.bind', () => {
  it('binds the bearer principal session until the token expiry, on a private response', async () => {
    const t = harness();
    const exp = NOW_SECONDS + 600;

    await expect(
      t.controller.bind(
        request({ exp }) as never,
        { generation: 4 },
        t.response as never,
      ),
    ).resolves.toEqual({ bound: true });

    expect(t.response.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
    expect(t.sessions.bind).toHaveBeenCalledWith(
      SCOPE,
      new Date(exp * 1000),
      4,
    );
  });

  it('a platform principal binds with no tenant', async () => {
    const t = harness();

    await t.controller.bind(
      request({ tenant_id: undefined }) as never,
      { generation: 1 },
      t.response as never,
    );

    expect(t.sessions.bind.mock.calls[0][0]).toEqual({
      ...SCOPE,
      tenantId: null,
    });
  });

  it.each([
    ['a token with no expiry', { exp: undefined }],
    ['a token that expired', { exp: NOW_SECONDS - 1 }],
    ['a principal without a provider session', { sessionId: undefined }],
    ['a principal without a subject', { sub: undefined }],
  ])('denies %s before the service', async (_label, user) => {
    const t = harness();

    await denied(
      t.controller.bind(
        request(user) as never,
        { generation: 1 },
        t.response as never,
      ),
    );

    expect(t.sessions.bind).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a cookie beside the bearer token',
      { authorization: 'Bearer t', cookie: 'bp=1' },
    ],
    ['no bearer token', {}],
    ['a non-bearer authorization', { authorization: 'Basic abc' }],
  ])('denies %s before the service', async (_label, headers) => {
    const t = harness();

    await denied(
      t.controller.bind(
        request({}, headers as Record<string, string>) as never,
        { generation: 1 },
        t.response as never,
      ),
    );

    expect(t.sessions.bind).not.toHaveBeenCalled();
  });
});

describe('NativeSessionController.logout', () => {
  it('cuts off the named session using this request access token, on a private response', async () => {
    const t = harness();

    await expect(
      t.controller.logout(
        request() as never,
        { sessionId: 'native-session-9' } as never,
        t.response as never,
      ),
    ).resolves.toEqual({ state: 'REVOKED' });

    expect(t.response.set).toHaveBeenCalledWith(BFF_PRIVATE_HEADERS);
    expect(t.sessions.logout).toHaveBeenCalledWith(
      SCOPE,
      'native-session-9',
      'access-token',
    );
  });

  it.each([
    [
      'a cookie beside the bearer token',
      request({}, { authorization: 'Bearer t', cookie: 'bp=1' }),
    ],
    ['no bearer token', request({}, {})],
    [
      'a principal without a provider session',
      request({ sessionId: undefined }),
    ],
  ])('denies %s before the service', async (_label, req) => {
    const t = harness();

    await denied(
      t.controller.logout(
        req as never,
        { sessionId: 'native-session-9' } as never,
        t.response as never,
      ),
    );

    expect(t.sessions.logout).not.toHaveBeenCalled();
  });
});
