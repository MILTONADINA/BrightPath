import { HttpException, UnauthorizedException } from '@nestjs/common';
import express from 'express';
import request from 'supertest';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import {
  BffSessionLifecycle,
  type BffLifetimePolicy,
} from './bff-session-lifecycle.helper';
import {
  BFF_SUBJECT_REFERENCE_ENV,
  BffSubjectReference,
} from './bff-subject-reference.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import { rotateSession, signIn } from './bff-web-session.response';

/**
 * Cloud wave C18 attack tests (AUTH-022, AUTH-047, AUTH-069). Each test sends
 * the hostile request through the real sign-in/refresh response adapters,
 * the real provider exchange (transport double), the real HTTP cookie policy
 * and the real lifecycle, and asserts the SECURE outcome.
 */
const userId = '20000000-0000-4000-8000-000000000001';
const otherUserId = '20000000-0000-4000-8000-000000000002';
const tenantId = '30000000-0000-4000-8000-000000000001';
const otherTenantId = '30000000-0000-4000-8000-000000000002';
const providerOrigin = 'https://identity.example.test';
const portalOrigin = 'https://portal.example.test';
// Wall-clock anchored: issueSession computes cookie Max-Age from the real
// Date.now(), so a fixed past instant would expire the absolute deadline and
// the cookie policy would refuse a valid sign-in once that instant had passed.
const now = Date.now();
const policy: BffLifetimePolicy = {
  idleMs: 600000,
  absoluteMs: 3600000,
  loginAttemptMs: 30000,
  refreshAttemptMs: 10000,
};
const FLOOR_MS = 1000;
const LOOKUP_MS = 4;
const PROVIDER_MS = 120;
const binding = {
  sessionId: '10000000-0000-4000-8000-000000000001',
  userId,
  tenantId,
  scope: 'tenant' as const,
  generation: 0,
};
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 17),
    encryptionKey: Buffer.alloc(32, 29),
  },
]);
const httpPolicy = new BffHttpPolicy(portalOrigin, 3600, crypto);
const subjectReference = BffSubjectReference.fromEnv({
  [BFF_SUBJECT_REFERENCE_ENV.key]: Buffer.alloc(32, 7).toString('base64url'),
});
const handle = crypto.createHandle().handle;
const rotatedHandle = crypto.createHandle().handle;

type ProviderAnswer = { status: number; body: Record<string, unknown> };
const tokens: ProviderAnswer = {
  status: 200,
  body: {
    token_type: 'bearer',
    access_token: 'provider-access',
    refresh_token: 'provider-refresh',
  },
};
const rejected = (error_code: string): ProviderAnswer => ({
  status: 400,
  body: { error_code, msg: `private provider detail ${error_code}` },
});

function harness(rows: Array<{ id: string }>, answer: ProviderAnswer) {
  let clock = 5000;
  const store = {
    beginLogin: jest.fn().mockResolvedValue('login-attempt'),
    probeAvailable: jest.fn().mockResolvedValue(undefined),
    create: jest.fn().mockResolvedValue({ handle, binding }),
    load: jest.fn().mockResolvedValue({
      binding,
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(now + policy.idleMs),
      absoluteExpiresAt: new Date(now + policy.absoluteMs),
    }),
    claimRefresh: jest.fn().mockResolvedValue({
      binding,
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(now + policy.idleMs),
      absoluteExpiresAt: new Date(now + policy.absoluteMs),
      attemptId: 'refresh-attempt',
    }),
    finishRefresh: jest.fn().mockResolvedValue({
      handle: rotatedHandle,
      binding: { ...binding, generation: 1 },
    }),
    failRefresh: jest.fn().mockResolvedValue(true),
    revoke: jest.fn().mockResolvedValue(true),
  };
  const transport = jest.fn(async () => {
    clock += PROVIDER_MS;
    return new Response(JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'content-type': 'application/json' },
    });
  });
  const provider = new BffProviderExchange(
    providerOrigin,
    'public-anon-key',
    5000,
    transport,
  );
  const principal = { userId, sub: userId, tenant_id: tenantId, role: 'x' };
  const strategy = {
    validateProviderAccessToken: jest.fn().mockResolvedValue(principal),
  };
  const authenticator = {
    authenticate: jest.fn().mockResolvedValue(principal),
  };
  const lifecycle = new BffSessionLifecycle(
    {
      $queryRaw: jest.fn().mockImplementation(async () => {
        clock += LOOKUP_MS;
        return rows;
      }),
    },
    store,
    provider,
    strategy,
    authenticator,
    policy,
    () => now,
    {
      refusalFloorMs: FLOOR_MS,
      monotonicNow: () => clock,
      sleep: async (ms: number) => {
        clock += ms;
      },
    },
  );
  const runtime: BffWebSessionRuntime = {
    policy: httpPolicy,
    authenticator: new BffSessionAuthenticator(store, strategy),
    lifecycle,
    idleMs: policy.idleMs,
    subjectReference,
  };
  const app = express();
  app.use(express.json());
  const answerWith =
    (step: (res: express.Response) => Promise<unknown>) =>
    async (_req: express.Request, res: express.Response) => {
      try {
        res.status(200).json(await step(res));
      } catch (error) {
        if (!(error instanceof HttpException)) throw error;
        res.status(error.getStatus()).json(error.getResponse());
      }
    };
  app.post(
    '/login',
    answerWith((res) =>
      signIn(
        runtime,
        { email: 'teacher@example.test', password: 'pw-attack' },
        res,
      ),
    ),
  );
  app.post(
    '/refresh',
    answerWith((res) => rotateSession(runtime, handle, res)),
  );
  const startedAt = clock;
  return {
    app,
    store,
    strategy,
    authenticator,
    transport,
    principal,
    elapsed: () => clock - startedAt,
  };
}

describe('C18 BFF login refusal uniformity (AUTH-022)', () => {
  it('AUTH-022: control: a valid sign-in does set the opaque session cookie', async () => {
    const h = harness([{ id: userId }], tokens);
    const response = await request(h.app).post('/login').expect(200);
    expect(response.headers['set-cookie']).toEqual([
      expect.stringContaining(`${BFF_COOKIE}=`),
    ]);
  });

  const variants: Array<{
    name: string;
    rows: Array<{ id: string }>;
    answer: ProviderAnswer;
    arrange?: (h: ReturnType<typeof harness>) => void;
  }> = [
    {
      name: 'unknown address',
      rows: [],
      answer: rejected('invalid_credentials'),
    },
    {
      name: 'wrong password',
      rows: [{ id: userId }],
      answer: rejected('invalid_credentials'),
    },
    {
      name: 'provider-banned account',
      rows: [{ id: userId }],
      answer: rejected('user_banned'),
    },
    {
      name: 'unconfirmed email',
      rows: [{ id: userId }],
      answer: rejected('email_not_confirmed'),
    },
    {
      name: 'suspended account (refused by the live-account validator)',
      rows: [{ id: userId }],
      answer: tokens,
      arrange: (h) =>
        h.strategy.validateProviderAccessToken.mockRejectedValue(
          new UnauthorizedException(
            'Account is not active. Please contact your administrator.',
          ),
        ),
    },
    {
      name: 'account suspended between exchange and session revalidation',
      rows: [{ id: userId }],
      answer: tokens,
      arrange: (h) =>
        h.authenticator.authenticate.mockRejectedValue(
          new UnauthorizedException(
            'Account is not active. Please contact your administrator.',
          ),
        ),
    },
  ];

  it('AUTH-022: unknown, wrong-password, banned, unconfirmed and suspended refusals are indistinguishable', async () => {
    const answers: Array<{ status: number; body: unknown; elapsed: number }> =
      [];
    // The comparison below is only meaningful with several refusal variants.
    expect(variants.length).toBeGreaterThan(1);
    for (const variant of variants) {
      const h = harness(variant.rows, variant.answer);
      variant.arrange?.(h);
      const response = await request(h.app).post('/login');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toMatch(
        /private provider detail|not active|banned|confirm/i,
      );
      // Exactly one provider call for every variant, unknown included.
      expect(h.transport).toHaveBeenCalledTimes(1);
      answers.push({
        status: response.status,
        body: response.body,
        elapsed: h.elapsed(),
      });
      // A session created before a late refusal never survives it.
      if (h.store.create.mock.calls.length > 0)
        expect(h.store.revoke).toHaveBeenCalledWith(handle);
    }
    for (const answer of answers)
      expect(answer).toEqual({
        status: 401,
        body: {
          statusCode: 401,
          message: 'Authentication failed',
          error: 'Unauthorized',
        },
        elapsed: FLOOR_MS,
      });
  });
});

describe('C18 BFF subject and tenant binding (AUTH-047 / AUTH-069)', () => {
  it('AUTH-047: a provider session for another subject creates no session and no cookie at sign-in', async () => {
    const h = harness([{ id: userId }], tokens);
    h.strategy.validateProviderAccessToken.mockResolvedValue({
      ...h.principal,
      userId: otherUserId,
      sub: otherUserId,
    });
    const response = await request(h.app).post('/login').expect(401);
    expect(response.body.message).toBe('Authentication failed');
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(h.store.create).not.toHaveBeenCalled();
    expect(h.elapsed()).toBe(FLOOR_MS);
  });

  it.each([
    ['AUTH-047: another subject', { userId: otherUserId, sub: otherUserId }],
    ['AUTH-069: a changed tenant link', { tenant_id: otherTenantId }],
    ['AUTH-069: a removed tenant link', { tenant_id: null }],
  ])(
    '%s at refresh: 401, cookie cleared, session revoked, no new cookie',
    async (_name, change) => {
      const h = harness([{ id: userId }], tokens);
      h.strategy.validateProviderAccessToken.mockResolvedValue({
        ...h.principal,
        ...change,
      });
      const response = await request(h.app).post('/refresh').expect(401);
      expect(response.headers['set-cookie']).toEqual([
        httpPolicy.clearCookie(),
      ]);
      expect(httpPolicy.clearCookie()).toContain('Max-Age=0');
      expect(h.store.finishRefresh).not.toHaveBeenCalled();
      expect(h.store.failRefresh).toHaveBeenCalledTimes(1);
      expect(h.store.revoke).toHaveBeenCalledWith(handle);
    },
  );

  it('AUTH-069: a binding change seen at post-rotation revalidation still ends the session and clears the cookie', async () => {
    const h = harness([{ id: userId }], tokens);
    h.authenticator.authenticate.mockRejectedValue(
      new UnauthorizedException('BFF session identity changed; sign in again'),
    );
    const response = await request(h.app).post('/refresh').expect(401);
    expect(response.headers['set-cookie']).toEqual([httpPolicy.clearCookie()]);
    expect(h.store.revoke).toHaveBeenCalledWith(handle);
  });

  it.each([
    ['AUTH-047: another subject', { userId: otherUserId, sub: otherUserId }],
    ['AUTH-069: a changed tenant link', { tenant_id: otherTenantId }],
    ['AUTH-069: a removed tenant link', { tenant_id: null }],
  ])(
    '%s: the session authenticator refuses the stored session',
    async (_name, change) => {
      const h = harness([{ id: userId }], tokens);
      h.strategy.validateProviderAccessToken.mockResolvedValue({
        ...h.principal,
        ...change,
      });
      const authenticator = new BffSessionAuthenticator(h.store, h.strategy);
      await expect(authenticator.authenticate(handle)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );
});
