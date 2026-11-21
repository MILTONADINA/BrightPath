import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';
import { BffHttpPolicy, BFF_COOKIE } from './bff-http-policy.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import type { BffRefreshClaim } from './bff-session.store';
import { BffIntakeGate, AmbiguousCredentialGuard } from './bff-intake.gate';
import { BffWebSessionController } from './bff-web-session.controller';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';

const origin = 'https://portal.brightpath.example';
const provider = 'https://identity.brightpath.example';
const secret = 'isolated-web-session-jwt-test-key-not-production';
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const sessionId = '40000000-0000-4000-8000-000000000001';
const password = 'correct-horse-battery';
const effect = jest.fn();
const COOKIE_RE = new RegExp(
  `^${BFF_COOKIE}=([A-Za-z0-9_.-]+); Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=\\d+; Expires=[^;]+$`,
);

@Controller('bff-fixture')
@UseGuards(SupabaseGuard)
class BoundaryController {
  @Get('principal')
  principal(@Req() req: Request) {
    const user = req.user as { sub: string; tenant_id: string };
    return { userId: user.sub, tenantId: user.tenant_id };
  }

  @Post('effect')
  mutate() {
    effect();
    return { ok: true };
  }
}

/** Test double for the durable store: same state machine, in memory. */
class FakeStore {
  readonly rows = new Map<
    string,
    {
      state: 'ACTIVE' | 'REFRESHING' | 'DEAD';
      binding: BffCredentialBinding;
      credentials: BffProviderCredentials;
      idleExpiresAt: Date;
      absoluteExpiresAt: Date;
      attemptId?: string;
    }
  >();
  constructor(private readonly crypto: BffSessionCrypto) {}

  async beginLogin(): Promise<string> {
    return randomUUID();
  }

  async create(
    _attempt: string,
    scope: { userId: string; scope: 'tenant'; tenantId: string },
    credentials: { accessToken: string; refreshToken: string },
    idleExpiresAt: Date,
    absoluteExpiresAt: Date,
  ) {
    const binding = { ...scope, sessionId: randomUUID(), generation: 0 };
    const { handle } = this.crypto.createHandle();
    this.rows.set(handle, {
      state: 'ACTIVE',
      binding,
      credentials,
      idleExpiresAt,
      absoluteExpiresAt,
    });
    return { handle, binding };
  }

  private active(handle: string) {
    const row = this.rows.get(handle);
    if (
      !row ||
      row.state !== 'ACTIVE' ||
      row.idleExpiresAt.getTime() <= Date.now() ||
      row.absoluteExpiresAt.getTime() <= Date.now()
    )
      throw new UnauthorizedException('BFF session is unavailable');
    return row;
  }

  async load(handle: string) {
    const row = this.active(handle);
    return {
      binding: row.binding,
      credentials: row.credentials,
      idleExpiresAt: row.idleExpiresAt,
      absoluteExpiresAt: row.absoluteExpiresAt,
    };
  }

  async claimRefresh(handle: string, deadline: Date) {
    const row = this.active(handle);
    row.state = 'REFRESHING';
    row.attemptId = randomUUID();
    row.idleExpiresAt = deadline;
    return {
      binding: row.binding,
      credentials: row.credentials,
      idleExpiresAt: row.idleExpiresAt,
      absoluteExpiresAt: row.absoluteExpiresAt,
      attemptId: row.attemptId,
    };
  }

  async finishRefresh(
    claim: BffRefreshClaim,
    credentials: BffProviderCredentials,
    idleExpiresAt: Date,
  ) {
    const found = [...this.rows.values()].find(
      (row) =>
        row.binding.sessionId === claim.binding.sessionId &&
        row.state === 'REFRESHING' &&
        row.attemptId === claim.attemptId,
    );
    if (!found) throw new UnauthorizedException('BFF session is unavailable');
    const old = found;
    old.state = 'DEAD';
    const binding = {
      ...claim.binding,
      generation: old.binding.generation + 1,
    };
    const { handle } = this.crypto.createHandle();
    this.rows.set(handle, {
      state: 'ACTIVE',
      binding,
      credentials,
      idleExpiresAt,
      absoluteExpiresAt: old.absoluteExpiresAt,
    });
    return { handle, binding };
  }

  async failRefresh(claim: BffRefreshClaim) {
    for (const row of this.rows.values()) {
      if (row.binding.sessionId === claim.binding.sessionId) row.state = 'DEAD';
    }
    return true;
  }

  async revoke(handle: string): Promise<boolean> {
    const row = this.rows.get(handle);
    if (row) row.state = 'DEAD';
    return true;
  }

  expire(handle: string): void {
    const row = this.rows.get(handle);
    if (row) row.idleExpiresAt = new Date(Date.now() - 1000);
  }
}

function accessToken(): string {
  return sign(
    { sub: userId, role: 'authenticated', session_id: sessionId },
    secret,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${provider}/auth/v1`,
      expiresIn: 300,
    },
  );
}

const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 19),
    encryptionKey: Buffer.alloc(32, 27),
  },
]);
const policy = new BffHttpPolicy(origin, 3600, crypto);
const browser = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

function prismaDouble() {
  return {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    user_sessions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    tenant_subscription: { findUnique: jest.fn() },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: { findUnique: jest.fn() },
    user_mfa: { findFirst: jest.fn() },
    // FR-014: the request snapshot also reads live role rows, leaf school and
    // the public user of the authenticated subject.
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ status: 'active', deleted_at: null }),
    },
    // FR-011: SupabaseGuard's archive admission (no transition = live tenant).
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
}

const allowBudget = async () => ({
  allowed: true,
  suppressAmplification: false,
  configVersion: 'test',
});

describe('ADR-005 BFF web-session endpoints over HTTP (AUTH-WEB-AC-002/003/004/010)', () => {
  let app: INestApplication;
  let store: FakeStore;
  let providerStub: { password: jest.Mock; refresh: jest.Mock };
  let refreshCount: number;
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };

  let prisma: ReturnType<typeof prismaDouble>;
  let strategy: SupabaseStrategy;

  async function build(
    runtime: BffWebSessionRuntime | null,
    extra: Provider[] = [],
    imports: NonNullable<ModuleMetadata['imports']> = [],
    intakeGate = true,
  ) {
    const module = await Test.createTestingModule({
      imports: [PassportModule, ...imports],
      controllers: [BffWebSessionController, BoundaryController],
      providers: [
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime },
        { provide: SupabaseStrategy, useValue: strategy },
        ...(intakeGate
          ? [{ provide: APP_GUARD, useClass: BffIntakeGate }]
          : []),
        // Feature 55: login reserves an abuse budget; this harness admits it.
        { provide: AbuseBudgetService, useValue: { reserve: allowBudget } },
        // SupabaseGuard's archive admission store; absent it fails closed.
        { provide: PrismaService, useValue: prisma },
        ...extra,
      ],
    })
      // FR-009 (feature 05): login also charges the durable password-login
      // budget; like the feature-55 abuse budget above, this harness admits
      // it (its own exhaustion/degradation contract is tested at the guard).
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  }

  /**
   * AppModule's real APP_GUARD registrations, read from its source: an entry is
   * conditional when it sits in a spread or a `? [` arm (the
   * `bffWebSessionRegistered(...)` switch, INV-SEC-035). Loading the whole
   * module graph here would cost minutes and prove nothing extra about wiring.
   */
  function appModuleGuards(): { name: string; conditional: boolean }[] {
    const source = readFileSync(join(__dirname, '..', 'app.module.ts'), 'utf8');
    return Array.from(
      source.matchAll(/\{ provide: APP_GUARD, useClass: (\w+) \}/g),
      (m) => {
        const at = m.index ?? 0;
        const line = source.slice(source.lastIndexOf('\n', at) + 1, at);
        return {
          name: m[1],
          conditional: /\.\.\.\(/.test(line) || /^\s*\?/.test(line),
        };
      },
    );
  }

  /** One shared Prisma double: lifecycle, strategy and account lookups agree. */
  function liveRuntime(): BffWebSessionRuntime {
    const db: Pick<PrismaService, '$queryRaw'> = prisma;
    const authenticator = new BffSessionAuthenticator(store, strategy);
    return {
      policy,
      authenticator,
      idleMs: 900_000,
      lifecycle: new BffSessionLifecycle(
        db,
        store,
        providerStub,
        strategy,
        authenticator,
        {
          idleMs: 900_000,
          absoluteMs: 3_600_000,
          loginAttemptMs: 60_000,
          refreshAttemptMs: 30_000,
        },
      ),
    };
  }

  beforeEach(async () => {
    jest.resetAllMocks();
    effect.mockReset();
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.SUPABASE_URL = provider;
    store = new FakeStore(crypto);
    prisma = prismaDouble();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: tenantId,
      status: 'active',
      must_change_password: false,
    });
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.user_sessions.findMany.mockResolvedValue([]);
    prisma.$queryRaw.mockResolvedValue([{ id: userId }]);
    // Built through Nest DI so the Prisma double is bound by its token, not cast.
    const strategyModule = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    strategy = strategyModule.get(SupabaseStrategy);
    refreshCount = 0;
    providerStub = {
      password: jest.fn(async (_email: string, given: string) => {
        if (given !== password)
          throw new UnauthorizedException('Authentication failed');
        return {
          accessToken: accessToken(),
          refreshToken: 'refresh-canary-login',
        };
      }),
      refresh: jest.fn(async () => {
        refreshCount += 1;
        return {
          accessToken: accessToken(),
          refreshToken: `refresh-canary-${refreshCount}`,
        };
      }),
    };
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(() => {
    if (previous.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = previous.secret;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
  });

  /** Set-Cookie values; Node always delivers them as an array. */
  function setCookies(res: { headers: Record<string, unknown> }): string[] {
    const value = res.headers['set-cookie'];
    if (!Array.isArray(value)) throw new Error('Set-Cookie header missing');
    return value.map((v) => String(v));
  }

  async function login(): Promise<{
    cookie: string;
    handle: string;
    body: any;
  }> {
    const res = await request(app.getHttpServer())
      .post('/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@school.example', password })
      .expect(200);
    const setCookie = setCookies(res);
    const match = COOKIE_RE.exec(setCookie[0]);
    expect(match).not.toBeNull();
    const handle = match![1];
    return { cookie: `${BFF_COOKIE}=${handle}`, handle, body: res.body };
  }

  const cookieHeaders = (
    cookie: string,
    csrf: string,
    extra: Record<string, string> = {},
  ) => ({
    ...browser,
    Cookie: cookie,
    'X-BP-CSRF': csrf,
    ...extra,
  });

  describe('switch on', () => {
    beforeEach(async () => {
      await build(liveRuntime());
    });

    it('login sets only the opaque __Host- cookie with every attribute and returns no provider token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(200);
      const setCookie = setCookies(res);
      expect(setCookie).toHaveLength(1);
      expect(setCookie[0]).toMatch(COOKIE_RE);
      expect(setCookie[0]).not.toMatch(/Domain=/i);
      expect(res.headers['cache-control']).toBe('private, no-store');
      // US-05.4 / FR-014: the browser-safe projection also states the
      // session assurance (no elevation yet: aal1) and whether MFA is owed.
      expect(res.body.principal).toEqual({
        userId,
        tenantId,
        role: 'authenticated',
        mustChangePassword: false,
        assurance: 'aal1',
        mfaRequired: false,
      });
      expect(typeof res.body.csrfToken).toBe('string');
      const text = JSON.stringify(res.body) + setCookie[0];
      expect(text).not.toContain('refresh-canary');
      expect(text).not.toContain('access_token');
      expect(res.body).not.toHaveProperty('accessToken');
      expect(res.body).not.toHaveProperty('refreshToken');
    });

    it.each([
      ['missing Origin', { Origin: undefined }],
      ['foreign Origin', { Origin: 'https://evil.example' }],
      ['cross-site metadata', { 'Sec-Fetch-Site': 'cross-site' }],
      ['document destination', { 'Sec-Fetch-Dest': 'document' }],
    ])('login denied before any provider call: %s', async (_name, override) => {
      const headers: Record<string, string | undefined> = {
        ...browser,
        ...override,
      };
      const req = request(app.getHttpServer()).post('/auth/web-session/login');
      for (const [k, v] of Object.entries(headers))
        if (v !== undefined) req.set(k, v);
      const res = await req
        .send({ email: 'staff@school.example', password })
        .expect(403);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(providerStub.password).not.toHaveBeenCalled();
    });

    it('login rejects a malformed body and wrong credentials without a cookie', async () => {
      await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'not-an-email', password })
        .expect(400);
      expect(providerStub.password).not.toHaveBeenCalled();
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password: 'wrong' })
        .expect(401);
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('status returns the principal and the session-bound CSRF value, never a token', async () => {
      const session = await login();
      const res = await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: session.cookie })
        .expect(200);
      expect(res.body.csrfToken).toBe(policy.csrfToken(session.handle));
      expect(res.body.principal.userId).toBe(userId);
      expect(JSON.stringify(res.body)).not.toContain('refresh-canary');
      expect(res.headers['cache-control']).toBe('private, no-store');
    });

    it('status without a cookie is 401 and a cookie+Bearer request is denied', async () => {
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set(browser)
        .expect(401);
      const session = await login();
      const denied = await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({
          ...browser,
          Cookie: session.cookie,
          Authorization: `Bearer ${accessToken()}`,
        })
        .expect(403);
      expect(denied.body).not.toHaveProperty('principal');
      expect(denied.body).not.toHaveProperty('csrfToken');
    });

    it('refresh rotates the handle: the new cookie works and the old handle is denied', async () => {
      const first = await login();
      const rotated = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(first.cookie, policy.csrfToken(first.handle)))
        .expect(200);
      const setCookie = setCookies(rotated);
      const next = COOKIE_RE.exec(setCookie[0])![1];
      expect(next).not.toBe(first.handle);
      expect(providerStub.refresh).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(rotated.body)).not.toContain('refresh-canary');

      // The old handle (and its CSRF value) is dead everywhere.
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: first.cookie })
        .expect(401);
      await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(first.cookie, policy.csrfToken(first.handle)))
        .expect(401);
      expect(providerStub.refresh).toHaveBeenCalledTimes(1);

      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: `${BFF_COOKIE}=${next}` })
        .expect(200);
    });

    it('a duplicate concurrent refresh has exactly one winner', async () => {
      const session = await login();
      const csrf = policy.csrfToken(session.handle);
      const [a, b] = await Promise.all([
        request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(session.cookie, csrf)),
        request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(session.cookie, csrf)),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 401]);
      expect(providerStub.refresh).toHaveBeenCalledTimes(1);
    });

    it('logout revokes the session and clears the cookie', async () => {
      const session = await login();
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(cookieHeaders(session.cookie, policy.csrfToken(session.handle)))
        .expect(204);
      const setCookie = setCookies(res);
      expect(setCookie[0]).toContain(`${BFF_COOKIE}=;`);
      expect(setCookie[0]).toContain('Max-Age=0');
      expect(setCookie[0]).toContain('HttpOnly');
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: session.cookie })
        .expect(401);
    });

    it('an expired handle cannot status, refresh or make a business effect', async () => {
      const session = await login();
      store.expire(session.handle);
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: session.cookie })
        .expect(401);
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set(cookieHeaders(session.cookie, policy.csrfToken(session.handle)))
        .send({})
        .expect(401);
      await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(session.cookie, policy.csrfToken(session.handle)))
        .expect(401);
      expect(providerStub.refresh).not.toHaveBeenCalled();
      expect(effect).not.toHaveBeenCalled();
    });

    it.each([
      ['missing CSRF', (c: string) => ({ ...browser, Cookie: c })],
      [
        'stale CSRF',
        (c: string) => ({ ...browser, Cookie: c, 'X-BP-CSRF': 'A'.repeat(43) }),
      ],
      [
        'malformed CSRF',
        (c: string) => ({ ...browser, Cookie: c, 'X-BP-CSRF': 'short' }),
      ],
      [
        'foreign Origin',
        (c: string, csrf: string) => ({
          ...browser,
          Cookie: c,
          'X-BP-CSRF': csrf,
          Origin: 'https://evil.example',
        }),
      ],
      [
        'null Origin',
        (c: string, csrf: string) => ({
          ...browser,
          Cookie: c,
          'X-BP-CSRF': csrf,
          Origin: 'null',
        }),
      ],
      [
        'cross-site metadata',
        (c: string, csrf: string) => ({
          ...browser,
          Cookie: c,
          'X-BP-CSRF': csrf,
          'Sec-Fetch-Site': 'cross-site',
        }),
      ],
      [
        'navigation destination',
        (c: string, csrf: string) => ({
          ...browser,
          Cookie: c,
          'X-BP-CSRF': csrf,
          'Sec-Fetch-Dest': 'document',
        }),
      ],
    ])(
      'refresh and logout deny %s before any store or provider effect',
      async (_name, build) => {
        const session = await login();
        const csrf = policy.csrfToken(session.handle);
        for (const path of ['refresh', 'logout']) {
          await request(app.getHttpServer())
            .post(`/auth/web-session/${path}`)
            .set(build(session.cookie, csrf))
            .expect(403);
        }
        expect(providerStub.refresh).not.toHaveBeenCalled();
        // The session survives the denied attempts.
        await request(app.getHttpServer())
          .get('/auth/web-session/status')
          .set({ ...browser, Cookie: session.cookie })
          .expect(200);
      },
    );

    it('a stale CSRF value from before rotation is denied on a business effect', async () => {
      const session = await login();
      const staleCsrf = policy.csrfToken(session.handle);
      const rotated = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(session.cookie, staleCsrf))
        .expect(200);
      const next = COOKIE_RE.exec(setCookies(rotated)[0])![1];
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set(cookieHeaders(`${BFF_COOKIE}=${next}`, staleCsrf))
        .send({})
        .expect(403);
      expect(effect).not.toHaveBeenCalled();
    });

    it('a valid same-origin cookie request with CSRF reaches the business effect exactly once', async () => {
      const session = await login();
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set(cookieHeaders(session.cookie, policy.csrfToken(session.handle)))
        .send({})
        .expect(201);
      expect(effect).toHaveBeenCalledTimes(1);
    });

    it('cookie+Bearer is denied before any effect or refresh, on every surface', async () => {
      const session = await login();
      const csrf = policy.csrfToken(session.handle);
      const bearer = { Authorization: `Bearer ${accessToken()}` };
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set(cookieHeaders(session.cookie, csrf, bearer))
        .send({})
        .expect(403);
      await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(session.cookie, csrf, bearer))
        .expect(403);
      expect(effect).not.toHaveBeenCalled();
      expect(providerStub.refresh).not.toHaveBeenCalled();
    });

    it('Bearer-only (native) requests are unchanged: no store lookup and the same accept/reject', async () => {
      const storeLoad = jest.spyOn(store, 'load');
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set('Authorization', `Bearer ${accessToken()}`)
        .send({})
        .expect(201);
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set('Authorization', 'Bearer invalid')
        .send({})
        .expect(401);
      await request(app.getHttpServer())
        .get('/bff-fixture/principal')
        .set('Authorization', `Bearer ${accessToken()}`)
        .expect(200);
      expect(storeLoad).not.toHaveBeenCalled();
      expect(effect).toHaveBeenCalledTimes(1);
    });

    it('a cookie without browser proof is denied at intake and never authenticates a native route', async () => {
      const session = await login();
      await request(app.getHttpServer())
        .get('/bff-fixture/principal')
        .set({ Cookie: session.cookie })
        .expect(403);
      const allowed = await request(app.getHttpServer())
        .get('/bff-fixture/principal')
        .set({ ...browser, Cookie: session.cookie })
        .expect(200);
      expect(allowed.body.userId).toBe(userId);
    });
  });

  describe('switch off (BFF_WEB_SESSION_ENABLED unset/false)', () => {
    beforeEach(async () => {
      await build(null);
    });

    it('every web-session route answers 404 before any other guard, with no cookie written', async () => {
      await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(404);
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set(browser)
        .set('Cookie', `${BFF_COOKIE}=garbage`)
        .expect(404);
      await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(browser)
        .expect(404);
      await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(browser)
        .expect(404);
      expect(providerStub.password).not.toHaveBeenCalled();
    });

    it('F10 AUTH-WEB-AC-004 rejects cookie plus Bearer in the wiring production boots with BFF off', async () => {
      // Production wiring, not an assumption: AppModule registers this guard
      // unconditionally and the intake gate only inside the switch, so this
      // is what refuses a mixed request with BFF off.
      const guards = appModuleGuards();
      expect(guards).toContainEqual({
        name: AmbiguousCredentialGuard.name,
        conditional: false,
      });
      expect(guards).toContainEqual({
        name: BffIntakeGate.name,
        conditional: true,
      });
      await app.close();
      await build(
        null,
        [{ provide: APP_GUARD, useClass: AmbiguousCredentialGuard }],
        [],
        false,
      );
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set('Authorization', `Bearer ${accessToken()}`)
        .set('Cookie', `${BFF_COOKIE}=garbage; ${BFF_COOKIE}=garbage`)
        .send({})
        .expect(403);
      expect(effect).not.toHaveBeenCalled();
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set('Authorization', `Bearer ${accessToken()}`)
        .send({})
        .expect(201);
      await request(app.getHttpServer())
        .post('/bff-fixture/effect')
        .set('Cookie', `${BFF_COOKIE}=${crypto.createHandle().handle}`)
        .send({})
        .expect(401);
      expect(effect).toHaveBeenCalledTimes(1);
    }, 30_000);
  });

  describe('idempotency isolation for session ceremonies (INV-CONC-008, ADR-005, SECURITY_SPEC 1.5 session-ceremony exemption)', () => {
    /** In-memory idempotency_keys double with the interceptor's Prisma calls. */
    function fakeIdempotencyKeys() {
      const rows = new Map<string, { response: unknown; expires_at: Date }>();
      return {
        rows,
        create: jest.fn(async ({ data }: { data: any }) => {
          if (rows.has(data.key)) {
            throw Object.assign(new Error('unique'), { code: 'P2002' });
          }
          rows.set(data.key, {
            response: data.response,
            expires_at: data.expires_at,
          });
          return data;
        }),
        findFirst: jest.fn(
          async ({ where }: { where: { key: string } }) =>
            rows.get(where.key) ?? null,
        ),
        update: jest.fn(async ({ where, data }: { where: any; data: any }) => {
          const row = rows.get(where.key);
          if (!row) throw new Error('missing');
          Object.assign(row, {
            response: data.response,
            expires_at: data.expires_at,
          });
          return row;
        }),
        updateMany: jest.fn(async () => ({ count: 0 })),
      };
    }

    let idem: ReturnType<typeof fakeIdempotencyKeys>;

    beforeEach(async () => {
      idem = fakeIdempotencyKeys();
      await build(liveRuntime(), [
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
        { provide: PrismaService, useValue: { idempotency_keys: idem } },
      ]);
    });

    it('a second session replaying the same Idempotency-Key runs its own refresh and never receives the first session response', async () => {
      const a = await login();
      const b = await login();
      const first = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(
          cookieHeaders(a.cookie, policy.csrfToken(a.handle), {
            'Idempotency-Key': 'shared-client-key',
          }),
        )
        .expect(200);
      const second = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(
          cookieHeaders(b.cookie, policy.csrfToken(b.handle), {
            'Idempotency-Key': 'shared-client-key',
          }),
        )
        .expect(200);
      const bNext = COOKIE_RE.exec(setCookies(second)[0])![1];
      expect(second.body.csrfToken).toBe(policy.csrfToken(bNext));
      expect(second.body.csrfToken).not.toBe(first.body.csrfToken);
      expect(providerStub.refresh).toHaveBeenCalledTimes(2);
      expect(idem.rows.size).toBe(0);
    });

    it('a second login replaying the same Idempotency-Key still issues its own cookie', async () => {
      await login();
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set({ ...browser, 'Idempotency-Key': 'shared-client-key' })
        .send({ email: 'staff@school.example', password })
        .expect(200);
      const setCookie = setCookies(res);
      expect(setCookie).toBeDefined();
      expect(setCookie[0]).toMatch(COOKIE_RE);
      expect(providerStub.password).toHaveBeenCalledTimes(2);
      expect(idem.rows.size).toBe(0);
    });

    it('a second logout replaying the same Idempotency-Key still revokes its own session', async () => {
      const a = await login();
      const b = await login();
      await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(
          cookieHeaders(a.cookie, policy.csrfToken(a.handle), {
            'Idempotency-Key': 'shared-client-key',
          }),
        )
        .expect(204);
      await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(
          cookieHeaders(b.cookie, policy.csrfToken(b.handle), {
            'Idempotency-Key': 'shared-client-key',
          }),
        )
        .expect(204);
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: b.cookie })
        .expect(401);
      expect(idem.rows.size).toBe(0);
    });

    it('a replayed refresh with the same key on the same session does not rotate twice', async () => {
      const session = await login();
      const headers = cookieHeaders(
        session.cookie,
        policy.csrfToken(session.handle),
        { 'Idempotency-Key': 'replay-key' },
      );
      const rotated = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(headers)
        .expect(200);
      const next = COOKIE_RE.exec(setCookies(rotated)[0])![1];
      // The replay carries the dead handle: denied, and the provider is not called again.
      await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(headers)
        .expect(401);
      expect(providerStub.refresh).toHaveBeenCalledTimes(1);
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: `${BFF_COOKIE}=${next}` })
        .expect(200);
      expect(idem.rows.size).toBe(0);
    });

    it('a replayed logout with the same key leaves the session revoked and creates no new session', async () => {
      const session = await login();
      const headers = cookieHeaders(
        session.cookie,
        policy.csrfToken(session.handle),
        { 'Idempotency-Key': 'replay-key' },
      );
      await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(headers)
        .expect(204);
      const rowsAfterFirst = store.rows.size;
      await request(app.getHttpServer())
        .post('/auth/web-session/logout')
        .set(headers)
        .expect(204);
      expect(store.rows.size).toBe(rowsAfterFirst);
      expect(providerStub.refresh).not.toHaveBeenCalled();
      await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: session.cookie })
        .expect(401);
      expect(idem.rows.size).toBe(0);
    });
  });

  describe('login rate limit (AUTH-WEB-ratelimit via existing throttler)', () => {
    it('the eleventh login attempt in the window is throttled before the provider is called', async () => {
      await build(
        liveRuntime(),
        [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
        [ThrottlerModule.forRoot([{ name: 'long', ttl: 60000, limit: 10 }])],
      );
      for (let i = 0; i < 10; i += 1) {
        await request(app.getHttpServer())
          .post('/auth/web-session/login')
          .set(browser)
          .send({ email: 'staff@school.example', password: 'wrong' });
      }
      await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password: 'wrong' })
        .expect(429);
      expect(providerStub.password).toHaveBeenCalledTimes(10);
    });
  });
});
