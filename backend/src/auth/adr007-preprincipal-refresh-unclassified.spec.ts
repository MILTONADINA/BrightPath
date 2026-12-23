let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});

import {
  Logger,
  ServiceUnavailableException,
  type HttpException,
} from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import {
  buildApp,
  call,
  seen,
  withWorld,
  type Route,
  type World,
} from './adr007-preprincipal-503.spec-helper';

/**
 * Review F3 (low): a non-HTTP error thrown inside refresh answered 500 with
 * the clearing Set-Cookie, while the same fault on sign-in is the registered
 * 503, so a caller could tell an internal fault (500) from an unavailability
 * (503) and from a refusal (401). ADR-007 section 7 / AC-006: every 503 of the
 * three routes is the one registered refusal, with no Set-Cookie; "a refusal
 * after the claim ends the session" (401) keeps clearing the cookie.
 */
describe('an unclassified failure of refresh or logout is the registered 503 (review F3)', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => warn.mockRestore());

  async function answer(route: Route, patch: Partial<World>) {
    const world = withWorld(patch);
    const app = await buildApp(world);
    try {
      return await call(app, route, world);
    } finally {
      await app.close();
    }
  }

  it.each([
    ['refresh', 'refresh_unclassified_failure', { strategyFails: true }],
    ['logout', 'logout_unclassified_failure', { revokeFails: true }],
    ['login', 'sign_in_unclassified_failure', { strategyFails: true }],
  ] as const)(
    '%s: a plain Error answers the same 503 as sign-in does, with no Set-Cookie and its own log token',
    async (route, token, patch) => {
      const res = await answer(route, patch);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(warn.mock.calls.map(([line]) => String(line))).toContain(
        `preprincipal_unavailable cause=${token}`,
      );
      const sibling = await answer('login', { strategyFails: true });
      expect(seen(res)).toEqual(seen(sibling));
    },
  );

  it('refresh: a plain Error before the claim (store read or claim) is the same registered 503', async () => {
    const policy = {
      idleMs: 600000,
      absoluteMs: 3600000,
      loginAttemptMs: 30000,
      refreshAttemptMs: 10000,
    };
    for (const failing of ['load', 'claimRefresh'] as const) {
      const material = {
        binding: {
          sessionId: 's',
          userId: 'u',
          scope: 'identity' as const,
          tenantId: null,
          generation: 0,
        },
        credentials: { accessToken: 'a', refreshToken: 'r' },
        idleExpiresAt: new Date(Date.now() + 600000),
        absoluteExpiresAt: new Date(Date.now() + 3600000),
      };
      const fail = jest.fn().mockRejectedValue(new Error('private detail'));
      const lifecycle = new BffSessionLifecycle(
        { $queryRaw: jest.fn() },
        {
          beginLogin: jest.fn(),
          probeAvailable: jest.fn(),
          create: jest.fn(),
          load:
            failing === 'load' ? fail : jest.fn().mockResolvedValue(material),
          claimRefresh: failing === 'claimRefresh' ? fail : jest.fn(),
          finishRefresh: jest.fn(),
          failRefresh: jest.fn(),
          revoke: jest.fn(),
        },
        { password: jest.fn(), refresh: jest.fn() },
        { validateProviderAccessToken: jest.fn() },
        { authenticate: jest.fn() },
        policy,
      );
      const onEnded = jest.fn();
      const error: unknown = await lifecycle
        .refresh('handle', onEnded)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(JSON.stringify((error as HttpException).getResponse())).toBe(
        JSON.stringify(releaseAuthorityUnavailable().getResponse()),
      );
      expect(onEnded).not.toHaveBeenCalled();
    }
    expect(
      warn.mock.calls.filter(
        ([line]) =>
          String(line) ===
          'preprincipal_unavailable cause=refresh_unclassified_failure',
      ),
    ).toHaveLength(2);
  });

  it('a real refusal after the claim (the provider token is another account) is still 401 and clears the cookie', async () => {
    const res = await answer('refresh', { strategyOtherAccount: true });
    expect(res.status).toBe(401);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('__Host-bp_session=');
    expect(cookie).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/);
  });
});
