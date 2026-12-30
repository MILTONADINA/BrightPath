// INV-VERIFY-024-TOPOLOGY: Verifies AppModule registers the BFF intake gate before every subscription and resource guard.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../bff-http-policy.helper';
import { BffIntakeGate } from '../bff-intake.gate';
import type { BffRouteMode } from '../bff-route-mode.decorator';
import type { BffWebSessionRuntime } from '../bff-web-session.runtime';
import { BffSessionStore } from '../bff-session.store';
import {
  BffSessionLifecycle,
  type BffLifetimePolicy,
} from '../bff-session-lifecycle.helper';

/**
 * Feature 42 FR-008 (BP-SESSION-CREATE-001; AC BP-BLUEPRINT-0121-R01-AC-001,
 * BP-BLUEPRINT-0136-R01-AC-001): every unsafe cookie-authenticated request
 * presents an exact allowed Origin, valid Fetch Metadata and a session-bound
 * CSRF header, failing closed before any business effect; cookie + Bearer is
 * rejected as ambiguous before subscription/resource guards; login attempts
 * are single-use, expiring and captured before the provider ceremony.
 *
 * Implementation under test: bff-http-policy.helper.ts (BffHttpPolicy),
 * bff-intake.gate.ts (BffIntakeGate, registered in app.module before the
 * SubscriptionGuard), bff-session.store.ts + bff-session-lifecycle.helper.ts
 * (beginLogin before provider.password) and the bff_begin_login /
 * bff_create_session SQL contracts.
 */

const ORIGIN = 'https://portal.brightpath.example';
const USER = '20000000-0000-4000-8000-000000000008';
const crypto = new BffSessionCrypto('k1', [
  { id: 'k1', handleKey: randomBytes(32), encryptionKey: randomBytes(32) },
]);
const policy = new BffHttpPolicy(ORIGIN, 43_200, crypto);
const handle = crypto.createHandle().handle;
const foreignHandle = crypto.createHandle().handle;

type Req = {
  method: string;
  headers: Record<string, string>;
  rawHeaders: string[];
  user?: unknown;
};
function request(
  method = 'POST',
  overrides: Record<string, string | undefined> = {},
): Req {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries({
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
    ...overrides,
  }))
    if (value !== undefined) headers[key] = value;
  return { method, headers, rawHeaders: Object.entries(headers).flat() };
}

/** Global guard chain in AppModule order: intake -> subscription -> handler. */
function pipeline(mode: BffRouteMode | undefined) {
  const authenticator = {
    authenticate: jest.fn(async () => ({ userId: USER, tenant_id: null })),
  };
  const runtime = {
    policy,
    authenticator,
    lifecycle: {},
    idleMs: 3_600_000,
  } as unknown as BffWebSessionRuntime;
  const reflector = {
    getAllAndOverride: () => mode,
  } as unknown as Reflector;
  const gate = new BffIntakeGate(reflector, runtime);
  const subscriptionGuard = jest.fn(() => true);
  const businessEffect = jest.fn();
  async function run(req: Req): Promise<void> {
    const response = { set: jest.fn() };
    const context = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => response,
      }),
      getHandler: () => run,
      getClass: () => Object,
    } as unknown as ExecutionContext;
    await gate.canActivate(context);
    subscriptionGuard();
    businessEffect();
  }
  return { run, authenticator, subscriptionGuard, businessEffect };
}

describe('FR-008 unsafe cookie request policy', () => {
  describe.each<BffRouteMode>(['principal', 'handle'])(
    'cookie-authenticated %s route',
    (mode) => {
      it('admits the exact same-origin unsafe request with its session CSRF', async () => {
        const p = pipeline(mode);
        await expect(p.run(request('POST'))).resolves.toBeUndefined();
        expect(p.businessEffect).toHaveBeenCalledTimes(1);
      });

      it.each<[string, Record<string, string | undefined>]>([
        ['missing Origin', { origin: undefined }],
        ['foreign Origin', { origin: 'https://evil.example' }],
        ['suffix-confusable Origin', { origin: `${ORIGIN}.evil.example` }],
        ['trailing-slash Origin', { origin: `${ORIGIN}/` }],
        ['http downgrade Origin', { origin: ORIGIN.replace('https', 'http') }],
        ['null Origin', { origin: 'null' }],
        ['cross-site Fetch Metadata', { 'sec-fetch-site': 'cross-site' }],
        ['same-site Fetch Metadata', { 'sec-fetch-site': 'same-site' }],
        ['missing Sec-Fetch-Site', { 'sec-fetch-site': undefined }],
        ['navigate mode', { 'sec-fetch-mode': 'navigate' }],
        ['no-cors mode', { 'sec-fetch-mode': 'no-cors' }],
        ['document destination', { 'sec-fetch-dest': 'document' }],
        ['missing CSRF header', { 'x-bp-csrf': undefined }],
        ['malformed CSRF header', { 'x-bp-csrf': 'not-a-proof' }],
        [
          'CSRF bound to a foreign session',
          { 'x-bp-csrf': policy.csrfToken(foreignHandle) },
        ],
      ])(
        'denies %s with no authentication, guard or business effect',
        async (_label, overrides) => {
          for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
            const p = pipeline(mode);
            await expect(p.run(request(method, overrides))).rejects.toThrow();
            expect(p.authenticator.authenticate).not.toHaveBeenCalled();
            expect(p.subscriptionGuard).not.toHaveBeenCalled();
            expect(p.businessEffect).not.toHaveBeenCalled();
          }
        },
      );

      it('denies a duplicated Origin or CSRF header (no first-wins parsing)', async () => {
        const p = pipeline(mode);
        const req = request('POST');
        req.rawHeaders.push('Origin', ORIGIN);
        await expect(p.run(req)).rejects.toThrow();
        expect(p.businessEffect).not.toHaveBeenCalled();
      });
    },
  );

  it.each<BffRouteMode | undefined>([
    undefined,
    'principal',
    'handle',
    'login',
  ])(
    'rejects cookie + Bearer as ambiguous before subscription guards (mode %s)',
    async (mode) => {
      const p = pipeline(mode);
      await expect(
        p.run(request('POST', { authorization: 'Bearer native-token' })),
      ).rejects.toThrow();
      await expect(
        p.run(request('GET', { authorization: 'Bearer native-token' })),
      ).rejects.toThrow();
      expect(p.authenticator.authenticate).not.toHaveBeenCalled();
      expect(p.subscriptionGuard).not.toHaveBeenCalled();
      expect(p.businessEffect).not.toHaveBeenCalled();
    },
  );

  it('registers the BFF intake gate before every subscription/resource guard', () => {
    const source = readFileSync(
      join(__dirname, '..', '..', 'app.module.ts'),
      'utf8',
    );
    const intake = source.indexOf('useClass: BffIntakeGate');
    expect(intake).toBeGreaterThan(-1);
    // The registered class is the intake gate module's export, not a look-alike.
    expect(source).toMatch(
      /import \{\s*AmbiguousCredentialGuard,\s*BffIntakeGate,\s*\} from '\.\/auth\/bff-intake\.gate';/,
    );
    for (const later of [
      'useClass: SubscriptionGuard',
      'useClass: MustChangePasswordGuard',
      'useClass: MfaPolicyGuard',
    ])
      expect(source.indexOf(later)).toBeGreaterThan(intake);
  });

  it('login ceremony still requires exact Origin and same-origin Fetch Metadata', async () => {
    for (const overrides of [
      { origin: 'https://evil.example' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-mode': 'navigate' },
    ]) {
      const p = pipeline('login');
      await expect(
        p.run(request('POST', { cookie: undefined, ...overrides })),
      ).rejects.toThrow();
      expect(p.businessEffect).not.toHaveBeenCalled();
    }
  });
});

/** Executes the bff_begin_login / bff_create_session SQL contracts. */
class LoginAttemptDb {
  attempts = new Map<
    string,
    { user: string; expires: number; consumed: boolean; epoch: number }
  >();
  sessions: string[] = [];
  epoch = 0;
  calls: string[] = [];
  readonly $queryRaw = jest.fn(async (query: Prisma.Sql) => {
    await Promise.resolve();
    const values = query.values;
    if (query.text.includes('bff_begin_login')) {
      this.calls.push('begin');
      const [user, attempt, expires] = values as [string, string, Date];
      if (expires.getTime() <= Date.now()) throw new Error('lifetime refused');
      this.attempts.set(attempt, {
        user,
        expires: expires.getTime(),
        consumed: false,
        epoch: this.epoch,
      });
      return [{ epoch: this.epoch }];
    }
    if (query.text.includes('bff_create_session')) {
      this.calls.push('create');
      const [attempt, user, session] = values as [string, string, string];
      const row = this.attempts.get(attempt);
      const ok =
        !!row &&
        row.user === user &&
        row.epoch === this.epoch &&
        !row.consumed &&
        row.expires > Date.now();
      if (ok && row) {
        row.consumed = true;
        this.sessions.push(session);
      }
      return [{ ok }];
    }
    if (query.text.includes('bff_revoke_session')) {
      this.calls.push('revoke');
      return [{ ok: false }];
    }
    if (query.text.includes('auth.users')) return [{ id: USER }];
    throw new Error(`unexpected statement: ${query.text}`);
  });
}

describe('FR-008 login attempts are single-use, expiring and captured first', () => {
  const lifetime: BffLifetimePolicy = {
    idleMs: 3_600_000,
    absoluteMs: 43_200_000,
    loginAttemptMs: 300_000,
    refreshAttemptMs: 30_000,
  };
  const scope = { userId: USER, scope: 'identity' as const, tenantId: null };
  const creds = { accessToken: 'a', refreshToken: 'r' };
  const later = (ms: number) => new Date(Date.now() + ms);

  it('a consumed attempt cannot create a second session', async () => {
    const db = new LoginAttemptDb();
    const store = new BffSessionStore(db, crypto);
    const attempt = await store.beginLogin(USER, later(300_000));
    await expect(
      store.create(attempt, scope, creds, later(3_600_000), later(43_200_000)),
    ).resolves.toBeDefined();
    await expect(
      store.create(attempt, scope, creds, later(3_600_000), later(43_200_000)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.sessions).toHaveLength(1);
  });

  it('an expired attempt is denied and issues no session', async () => {
    const db = new LoginAttemptDb();
    const store = new BffSessionStore(db, crypto);
    const attempt = await store.beginLogin(USER, later(300_000));
    db.attempts.get(attempt)!.expires = Date.now() - 1;
    await expect(
      store.create(attempt, scope, creds, later(3_600_000), later(43_200_000)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.sessions).toHaveLength(0);
  });

  it('an unknown/forged attempt id is denied', async () => {
    const db = new LoginAttemptDb();
    const store = new BffSessionStore(db, crypto);
    await expect(
      store.create(
        randomUUID(),
        scope,
        creds,
        later(3_600_000),
        later(43_200_000),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('a revoke-all epoch bump invalidates an outstanding attempt', async () => {
    const db = new LoginAttemptDb();
    const store = new BffSessionStore(db, crypto);
    const attempt = await store.beginLogin(USER, later(300_000));
    db.epoch += 1;
    await expect(
      store.create(attempt, scope, creds, later(3_600_000), later(43_200_000)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('captures the attempt before provider I/O; no attempt means no provider call', async () => {
    const order: string[] = [];
    const store = {
      beginLogin: jest.fn(async () => {
        order.push('beginLogin');
        return randomUUID();
      }),
      create: jest.fn(async () => {
        order.push('create');
        return { handle, binding: { ...scope, sessionId: 's', generation: 0 } };
      }),
      load: jest.fn(),
      claimRefresh: jest.fn(),
      finishRefresh: jest.fn(),
      failRefresh: jest.fn(),
      revoke: jest.fn(async () => true),
    };
    const provider = {
      password: jest.fn(async () => {
        order.push('provider');
        return creds;
      }),
      refresh: jest.fn(),
    };
    const db = new LoginAttemptDb();
    const lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      {
        validateProviderAccessToken: jest.fn(async () => ({
          userId: USER,
          tenant_id: null,
        })),
      } as never,
      { authenticate: jest.fn(async () => ({ userId: USER })) } as never,
      lifetime,
    );
    await lifecycle.passwordLogin('user@example.test', 'pw');
    expect(order).toEqual(['beginLogin', 'provider', 'create']);

    store.beginLogin.mockRejectedValueOnce(new Error('storage down'));
    provider.password.mockClear();
    await expect(
      lifecycle.passwordLogin('user@example.test', 'pw'),
    ).rejects.toThrow();
    expect(provider.password).not.toHaveBeenCalled();
  });
});

describe('BP-SESSION-CREATE-001 FR-008 unsafe cookie requests fail closed', () => {
  it('BP-SESSION-CREATE-001 FR-008: bad Origin/Fetch Metadata/CSRF or cookie+Bearer never reach guards or effects, and a login attempt is single-use', async () => {
    for (const overrides of [
      { origin: 'https://evil.example' },
      { 'sec-fetch-site': 'cross-site' },
      { 'x-bp-csrf': policy.csrfToken(foreignHandle) },
      { 'x-bp-csrf': undefined },
    ] as Record<string, string | undefined>[]) {
      const p = pipeline('principal');
      await expect(p.run(request('POST', overrides))).rejects.toThrow();
      expect(p.authenticator.authenticate).not.toHaveBeenCalled();
      expect(p.subscriptionGuard).not.toHaveBeenCalled();
      expect(p.businessEffect).not.toHaveBeenCalled();
    }
    const ambiguous = pipeline('principal');
    await expect(
      ambiguous.run(request('POST', { authorization: 'Bearer tok' })),
    ).rejects.toThrow();
    expect(ambiguous.subscriptionGuard).not.toHaveBeenCalled();
    expect(ambiguous.businessEffect).not.toHaveBeenCalled();
    const ok = pipeline('principal');
    await expect(ok.run(request('POST'))).resolves.toBeUndefined();
    expect(ok.businessEffect).toHaveBeenCalledTimes(1);

    const db = new LoginAttemptDb();
    const store = new BffSessionStore(db, crypto);
    const later = (ms: number) => new Date(Date.now() + ms);
    const scope = { userId: USER, scope: 'identity' as const, tenantId: null };
    const creds = { accessToken: 'a', refreshToken: 'r' };
    const attempt = await store.beginLogin(USER, later(300_000));
    await store.create(
      attempt,
      scope,
      creds,
      later(3_600_000),
      later(43_200_000),
    );
    await expect(
      store.create(attempt, scope, creds, later(3_600_000), later(43_200_000)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.sessions).toHaveLength(1);
  });
});
