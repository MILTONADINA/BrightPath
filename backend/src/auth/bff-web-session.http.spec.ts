// INV-VERIFY-024-TOPOLOGY: Verifies AppModule APP_GUARD registration order and conditional wiring, which no module can invoke without booting the whole graph.
import {
  Controller,
  Get,
  Logger,
  Post,
  Req,
  UseGuards,
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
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
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AuthorityGenerationGuard } from '../tenancy-lifecycle/authority-generation.guard';
import { AuthorityGenerationService } from '../tenancy-lifecycle/authority-generation.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { BffMfaChallengeController } from './web-ceremonies/bff-mfa-challenge.controller';
import { WEB_CEREMONIES_RUNTIME } from './web-ceremonies/web-ceremonies.runtime';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import {
  BFF_SUBJECT_REFERENCE_ENV,
  BffSubjectReference,
} from './bff-subject-reference.helper';

const origin = 'https://portal.brightpath.example';
const provider = 'https://identity.brightpath.example';
const secret = 'isolated-web-session-jwt-test-key-not-production';
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const sessionId = '40000000-0000-4000-8000-000000000001';
const password = 'correct-horse-battery';
/** ADR-007 §7 server-held subject-reference key of this harness (test-only). */
const subjects = BffSubjectReference.fromEnv({
  [BFF_SUBJECT_REFERENCE_ENV.key]: Buffer.alloc(32, 41).toString('base64url'),
});
const unkeyed = BffSubjectReference.fromEnv({});
const subjectReference = subjects.of(userId);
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
  readonly authority = new Map<
    string,
    {
      authority_tenant_generation: bigint | null;
      authority_principal_generation: bigint | null;
    }
  >();
  authorityAtCreation = () => ({
    authority_tenant_generation: 0n,
    authority_principal_generation: 0n,
  });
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

  async probeAvailable(): Promise<void> {}

  async create(
    _attempt: string,
    scope: { userId: string; scope: 'tenant'; tenantId: string },
    credentials: { accessToken: string; refreshToken: string },
    idleExpiresAt: Date,
    absoluteExpiresAt: Date,
  ) {
    const binding = { ...scope, sessionId: randomUUID(), generation: 0 };
    this.authority.set(binding.sessionId, this.authorityAtCreation());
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
    authority_generations: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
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
    /** INV-SEC-080: keep the real durable password-login budget guard. */
    realLoginBudget = false,
    intakeGate = true,
    extraControllers: NonNullable<ModuleMetadata['controllers']> = [],
  ) {
    const builder = Test.createTestingModule({
      imports: [PassportModule, ...imports],
      controllers: [
        BffWebSessionController,
        BoundaryController,
        ...extraControllers,
      ],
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
    });
    if (!realLoginBudget) {
      // FR-009 (feature 05): login also charges the durable password-login
      // budget; like the feature-55 abuse budget above, this harness admits
      // it (its own exhaustion/degradation contract is tested at the guard).
      builder
        .overrideGuard(PasswordLoginBudgetGuard)
        .useValue({ canActivate: () => true });
    }
    const module = await builder.compile();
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
  function liveRuntime(
    subjectReference: BffSubjectReference = subjects,
  ): BffWebSessionRuntime {
    const db: Pick<PrismaService, '$queryRaw'> = prisma;
    const authenticator = new BffSessionAuthenticator(store, strategy);
    return {
      policy,
      authenticator,
      subjectReference,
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
        Date.now,
        // INV-SEC-082's refusal floor has its own spec; these HTTP budget
        // cases send many sequential refusals and test the ceilings only.
        { refusalFloorMs: 0 },
      ),
    };
  }

  beforeEach(async () => {
    jest.resetAllMocks();
    effect.mockReset();
    process.env.SUPABASE_JWT_SECRET = secret;
    // F4: the legacy HS256 secret is admitted only by this explicit opt-in.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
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

  describe('INV-SEC-166 session-bound authority freshness', () => {
    async function generationRuntime() {
      let tenantGeneration = 0n;
      let principalGeneration = 0n;
      let authorityUnavailable = false;
      store.authorityAtCreation = () => ({
        authority_tenant_generation: tenantGeneration,
        authority_principal_generation: principalGeneration,
      });
      prisma.authority_generations.findMany.mockImplementation(async () => [
        {
          subject_kind: 'tenant',
          subject_id: tenantId,
          generation: tenantGeneration,
        },
        {
          subject_kind: 'principal',
          subject_id: userId,
          generation: principalGeneration,
        },
      ]);
      prisma.$queryRaw.mockImplementation(
        async (sql: { sql: string; values: unknown[] }) => {
          if (sql.sql.includes('INSERT INTO public.authority_generations')) {
            if (sql.values[1] === 'tenant')
              return [{ generation: ++tenantGeneration }];
            return [{ generation: ++principalGeneration }];
          }
          if (sql.sql.includes('authority_tenant_generation')) {
            if (authorityUnavailable)
              throw new Error('session authority unavailable');
            const stamp = store.authority.get(String(sql.values[0]));
            return stamp ? [stamp] : [];
          }
          return [{ id: userId }];
        },
      );
      const factors = jest.fn(async () => [{ factor_ref: randomUUID() }]);
      const start = () =>
        build(
          liveRuntime(),
          [
            AuthorityGenerationService,
            { provide: APP_GUARD, useClass: MfaPolicyGuard },
            { provide: APP_GUARD, useClass: AuthorityGenerationGuard },
            {
              provide: WEB_CEREMONIES_RUNTIME,
              useValue: {
                context: { policy, store, crypto },
                mfa: { factors },
              },
            },
          ],
          [],
          false,
          true,
          [BffMfaChallengeController],
        );
      await start();
      const service = app.get(AuthorityGenerationService);
      const change = async (tenantWide = false) => {
        // The fixture changes the live role rows and executes the real monotonic
        // generation writer; generation is not a timestamp or a session rotation.
        prisma.user_roles.findMany.mockResolvedValue([
          { role: 'teacher', organization_id: null },
        ]);
        prisma.$transaction.mockImplementation(
          async (body: (tx: typeof prisma) => Promise<unknown>) => body(prisma),
        );
        await prisma.$transaction((tx: typeof prisma) =>
          service.bump(tx, {
            tenantId,
            principalId: tenantWide ? null : userId,
            reason: tenantWide ? 'SUBSCRIPTION' : 'ROLE',
            actorUserId: userId,
          }),
        );
      };
      return {
        change,
        factors,
        failAuthorityRead: () => {
          authorityUnavailable = true;
        },
        restart: async () => {
          await app.close();
          await start();
        },
      };
    }

    it.each([false, true])(
      'accepts a fresh sign-in after the last authority change (tenant-wide=%s), including its FIRST factor discovery and authorized read',
      async (tenantWide) => {
        const { change, factors } = await generationRuntime();
        const old = await login();
        await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(cookieHeaders(old.cookie, old.body.csrfToken))
          .expect(200);
        await change(tenantWide);
        const fresh = await login();
        expect(fresh.handle).not.toBe(old.handle);
        const found = await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
          .expect(200);
        expect(found.body).toHaveLength(1);
        await request(app.getHttpServer())
          .get('/bff-fixture/principal')
          .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
          .expect(200)
          .expect({ userId, tenantId });
        expect(factors).toHaveBeenCalledTimes(2);
      },
    );

    it.each([false, true])(
      'keeps the pre-change session refused on every retry, even after fresh sign-in (tenant-wide=%s)',
      async (tenantWide) => {
        const { change, factors } = await generationRuntime();
        const old = await login();
        await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(cookieHeaders(old.cookie, old.body.csrfToken))
          .expect(200);
        await change(tenantWide);
        for (const path of [
          '/auth/web-session/mfa/factors',
          '/bff-fixture/principal',
        ]) {
          const denied = await request(app.getHttpServer())
            .get(path)
            .set(cookieHeaders(old.cookie, old.body.csrfToken))
            .expect(403);
          expect(denied.body.code).toBe('AUTHORITY.GENERATION.STALE');
        }
        const fresh = await login();
        await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
          .expect(200);
        const denied = await request(app.getHttpServer())
          .get('/bff-fixture/principal')
          .set(cookieHeaders(old.cookie, old.body.csrfToken))
          .expect(403);
        expect(denied.body.code).toBe('AUTHORITY.GENERATION.STALE');
        expect(factors).toHaveBeenCalledTimes(2);
      },
    );

    it('refuses the old session on a cold instance and after refresh while a fresh session works', async () => {
      const { change, restart } = await generationRuntime();
      const old = await login();
      await change();
      await restart();
      const denied = await request(app.getHttpServer())
        .get('/auth/web-session/mfa/factors')
        .set(cookieHeaders(old.cookie, old.body.csrfToken))
        .expect(403);
      expect(denied.body.code).toBe('AUTHORITY.GENERATION.STALE');
      const refreshed = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(old.cookie, old.body.csrfToken))
        .expect(200);
      const rotated = setCookies(refreshed)[0].split(';')[0];
      const stillDenied = await request(app.getHttpServer())
        .get('/auth/web-session/mfa/factors')
        .set(cookieHeaders(rotated, refreshed.body.csrfToken))
        .expect(403);
      expect(stillDenied.body.code).toBe('AUTHORITY.GENERATION.STALE');
      const fresh = await login();
      await request(app.getHttpServer())
        .get('/auth/web-session/mfa/factors')
        .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
        .expect(200);
    });

    it('fails closed for legacy or missing session stamps and unavailable authority storage', async () => {
      const { factors, failAuthorityRead } = await generationRuntime();
      const fresh = await login();
      const id = [...store.authority.keys()][0];
      for (const stamp of [
        {
          authority_tenant_generation: null,
          authority_principal_generation: null,
        },
        {
          authority_tenant_generation: 0n,
          authority_principal_generation: null,
        },
      ]) {
        store.authority.set(id, stamp);
        const denied = await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
          .expect(403);
        expect(denied.body.code).toBe('AUTHORITY.GENERATION.STALE');
      }
      store.authority.delete(id);
      const missing = await request(app.getHttpServer())
        .get('/auth/web-session/mfa/factors')
        .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
        .expect(403);
      expect(missing.body.code).toBe('AUTHORITY.GENERATION.STALE');
      failAuthorityRead();
      const unavailable = await request(app.getHttpServer())
        .get('/auth/web-session/mfa/factors')
        .set(cookieHeaders(fresh.cookie, fresh.body.csrfToken))
        .expect(503);
      expect(unavailable.body.code).toBe('AUTHORITY.GENERATION.UNAVAILABLE');
      expect(factors).not.toHaveBeenCalled();
    });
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
      // ADR-007 §7 (TRUST-R4): the answer is the subject reference and the
      // CSRF token only; assurance and the MFA prompt moved to status.
      expect(res.body).toEqual({
        subjectReference,
        csrfToken: expect.any(String),
      });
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
      // US-05.4 / FR-014: the stage-two status read states the principal,
      // the session assurance (no elevation yet: aal1), whether MFA is owed
      // and the same subject reference the sign-in answered.
      expect(res.body.principal).toEqual({
        userId,
        tenantId,
        role: 'authenticated',
        mustChangePassword: false,
        assurance: 'aal1',
        mfaRequired: false,
        subjectReference: session.body.subjectReference,
      });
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

  // INV-SEC-080: the per-address login ceiling is the configured durable
  // abuse budget, never a generic per-IP throttle tier. A cookie-only BFF call
  // carries no bearer, so the generic tracker is `req.ip`; the removed
  // `long: 10/min` decorator was tighter than the address budget and 429'd a
  // shared-NAT school morning rush.
  describe('INV-SEC-080: the login address ceiling is the configured abuse budget', () => {
    const hashKey = Buffer.alloc(32, 7).toString('base64url');
    const budgetEnv = (overrides: Record<string, string> = {}) => ({
      AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
      AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
      AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
      AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
      AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
      AUTH_CEREMONY_HASH_KEY: hashKey,
      ...overrides,
    });
    const budgetVariables = Object.keys(budgetEnv());
    const before = { ...process.env };

    function bindEnv(overrides: Record<string, string> = {}) {
      Object.assign(process.env, budgetEnv(overrides));
    }

    /**
     * Durable budget twin: counts `auth_abuse_budgets` charges per
     * (scope, keyed identifier) and answers every other raw query as the
     * provider-user lookup the session lifecycle makes.
     */
    function budgetStore() {
      const counts = new Map<string, number>();
      prisma.$queryRaw.mockImplementation(
        async (sql: { sql?: string; values?: unknown[] }) => {
          if (!(sql?.sql ?? '').includes('auth_abuse_budgets')) {
            return [{ id: userId }];
          }
          const key = String(sql.values?.[0]);
          const next = (counts.get(key) ?? 0) + 1;
          counts.set(key, next);
          return [{ count: next }];
        },
      );
      // Give-back twin of AuthAbuseBudgetService.release: floor at zero.
      (prisma as { $executeRaw?: jest.Mock }).$executeRaw = jest.fn(
        async (sql: { values?: unknown[] }) => {
          const key = String(sql.values?.[0]);
          counts.set(key, Math.max(0, (counts.get(key) ?? 0) - 1));
          return 1;
        },
      );
    }

    /**
     * The real production generic tiers (app.module.ts via throttlerTiers):
     * login must bypass every one of them, so a tier added, renamed or
     * re-limited there reaches this test instead of a hand-copied stub.
     */
    const genericTiers = () =>
      ThrottlerModule.forRoot(throttlerTiers(process.env));

    const login = (email: string, given: string) =>
      request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email, password: given });

    beforeEach(() => {
      bindEnv();
      budgetStore();
    });

    afterAll(() => {
      for (const name of budgetVariables) {
        if (before[name] === undefined) delete process.env[name];
        else process.env[name] = before[name];
      }
    });

    it('15 distinct accounts from one address in a minute all reach the credential check (no 429)', async () => {
      await build(
        liveRuntime(),
        [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
        [genericTiers()],
        true,
      );
      const statuses: number[] = [];
      for (let i = 0; i < 15; i += 1) {
        const res = await login(`teacher${i}@school.example`, password);
        statuses.push(res.status);
      }
      expect(statuses).toEqual(Array.from({ length: 15 }, () => 200));
      expect(providerStub.password).toHaveBeenCalledTimes(15);
    });

    it('every tier in the real module list is named in the login skip list', () => {
      const tiers = throttlerTiers(process.env);
      expect(tiers.length).toBeGreaterThan(0);
      for (const tier of tiers) {
        // @nestjs/throttler reads one `THROTTLER:SKIP<name>` metadata entry per
        // throttler name (throttler.constants/js, throttler.guard.js).
        expect(
          Reflect.getMetadata(
            `THROTTLER:SKIP${tier.name}`,
            BffWebSessionController.prototype.login,
          ),
        ).toBe(true);
      }
    });

    it('the address ceiling is the configured source budget, not a hard-coded tier', async () => {
      bindEnv({ AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '3' });
      await build(liveRuntime(), [], [], true);
      // CTO-LOGIN-BUDGET-001 (changed expectation): wrong passwords spend the
      // address budget; successful sign-ins are handed back.
      for (const email of ['a', 'b', 'c']) {
        await login(`${email}@school.example`, 'wrong-password').expect(401);
      }
      await login('d@school.example', 'wrong-password').expect(429);
      expect(providerStub.password).toHaveBeenCalledTimes(3);
    });

    it('the sixth wrong password for one identifier inside 900 s is refused before the provider', async () => {
      await build(liveRuntime(), [], [], true);
      for (let i = 0; i < 5; i += 1) {
        await login('teacher@school.example', 'wrong-password').expect(401);
      }
      await login('teacher@school.example', 'wrong-password').expect(429);
      expect(providerStub.password).toHaveBeenCalledTimes(5);
    });

    // INV-SEC-123 (changed expectation): this single-address harness cannot
    // reach the global ceiling any more, because the per-address budget is
    // enforced below it and successes never consume. The multi-source proofs
    // are in login-budget-abuse.spec.ts and bp-identity-password-001-fr-002.spec.ts;
    // here the invariant is that a source budget at or above the global one is
    // unconfigured and refuses every attempt before the provider.
    it('a source ceiling at or above the global ceiling fails closed before the provider', async () => {
      bindEnv({
        AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '3',
        AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '3',
      });
      await build(liveRuntime(), [], [], true);
      await login('a@school.example', password).expect(429);
      expect(providerStub.password).not.toHaveBeenCalled();
    });

    it('CTO-LOGIN-BUDGET-001: successful sign-ins never consume the strict budget', async () => {
      await build(liveRuntime(), [], [], true);
      const statuses: number[] = [];
      for (let i = 0; i < 8; i += 1) {
        const response = await login('teacher@school.example', password);
        statuses.push(response.status);
      }
      // Eight successes in a row from one address: none may be refused by the strict budget.
      expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 200]);
    });
  });
  // ADR-007 §7 (TRUST-R4): "A response of any of the three carries nothing
  // beyond an opaque per-account subject reference, the CSRF token and the
  // outcome; it carries no tenant, school or role content." Walked through the
  // production response interceptor and exception filter, so the bodies and
  // headers are the ones the portal receives.
  describe('ADR-007 §7 pre-principal answers of sign-in, refresh and logout', () => {
    /** Keys of the shipped success and typed-refusal envelopes. */
    const ENVELOPE_KEYS = new Set([
      'success',
      'data',
      'meta',
      'timestamp',
      'message',
      'error',
      'code',
      'message_key',
      'correlation_id',
      'envelope_version',
      'retryable',
      'retryability',
      'reconciliation',
      'client_transition',
      'request_id',
      'path',
      'method',
      'user_key',
      'next_action',
      // 400 only: the validation messages of the submitted fields.
      'errors',
      'validation',
    ]);
    /** The only answer content §7 admits. */
    const ANSWER_KEYS = new Set(['subjectReference', 'csrfToken']);
    /** Every response header a pre-principal answer may carry. */
    const HEADER_NAMES = new Set([
      'x-powered-by',
      'cache-control',
      // BFF_PRIVATE_HEADERS (bff-http-policy.helper.ts): no shared cache.
      'cdn-cache-control',
      'vercel-cdn-cache-control',
      'pragma',
      'surrogate-control',
      'x-content-type-options',
      'x-request-id',
      // CTO-LOGIN-BUDGET-001: a throttled answer carries the true time left.
      'retry-after',
      'set-cookie',
      'content-type',
      'content-length',
      'etag',
      'vary',
      'date',
      'connection',
      'keep-alive',
    ]);
    const hashKey = Buffer.alloc(32, 7).toString('base64url');
    const budgetEnv: Record<string, string> = {
      AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '5',
      AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '1',
      AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '60',
      AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '300',
      AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '60',
      AUTH_CEREMONY_HASH_KEY: hashKey,
    };
    const envBefore = { ...process.env };
    const walked: string[] = [];

    afterAll(() => {
      for (const name of Object.keys(budgetEnv)) {
        if (envBefore[name] === undefined) delete process.env[name];
        else process.env[name] = envBefore[name];
      }
    });

    /** Every object key at any depth, with its path. */
    function keysOf(value: unknown, path = ''): string[] {
      if (Array.isArray(value))
        return value.flatMap((v, i) => keysOf(v, `${path}[${i}]`));
      if (value === null || typeof value !== 'object') return [];
      return Object.entries(value).flatMap(([k, v]) => [
        `${path}.${k}`,
        ...keysOf(v, `${path}.${k}`),
      ]);
    }

    /**
     * Fails on any key outside the envelope and the §7 answer, on any header
     * outside the list, and on the account id, tenant id, session id or role
     * value anywhere in the body or the headers.
     */
    function assertPreprincipal(
      name: string,
      res: { status: number; body: unknown; headers: Record<string, unknown> },
    ): void {
      walked.push(`${name} ${res.status}`);
      const keys = keysOf(res.body);
      const foreign = keys.filter((path) => {
        const key = path.slice(path.lastIndexOf('.') + 1);
        if (path.startsWith('.data.')) return !ANSWER_KEYS.has(key);
        if (path.startsWith('.error.errors.')) return false; // validation list
        return !ENVELOPE_KEYS.has(key);
      });
      expect({ name, foreign }).toEqual({ name, foreign: [] });
      const names = Object.keys(res.headers).filter(
        (h) => !HEADER_NAMES.has(h.toLowerCase()),
      );
      expect({ name, names }).toEqual({ name, names: [] });
      const text = `${JSON.stringify(res.body ?? null)}\n${JSON.stringify(res.headers)}`;
      for (const secret of [userId, tenantId, sessionId, '"authenticated"'])
        expect({ name, leaks: text.includes(secret) }).toEqual({
          name,
          leaks: false,
        });
      expect(text).not.toMatch(
        /mustChangePassword|mfaRequired|assurance|tenantId|userId|"role"/,
      );
    }

    const production = [
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ];

    async function signIn(): Promise<{
      cookie: string;
      handle: string;
      csrf: string;
    }> {
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(200);
      const handle = COOKIE_RE.exec(setCookies(res)[0])![1];
      return {
        cookie: `${BFF_COOKIE}=${handle}`,
        handle,
        csrf: policy.csrfToken(handle),
      };
    }

    it('walks every answer and typed refusal of the three and finds only the subject reference, the CSRF token and the outcome', async () => {
      await build(liveRuntime(), production);
      const server = () => request(app.getHttpServer());
      const ok = await server()
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(200);
      assertPreprincipal('login success', ok);
      expect(ok.body.data).toEqual({
        subjectReference,
        csrfToken: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      });
      assertPreprincipal(
        'login wrong password',
        await server()
          .post('/auth/web-session/login')
          .set(browser)
          .send({ email: 'staff@school.example', password: 'wrong' })
          .expect(401),
      );
      prisma.$queryRaw.mockResolvedValueOnce([]);
      assertPreprincipal(
        'login unknown account',
        await server()
          .post('/auth/web-session/login')
          .set(browser)
          .send({ email: 'nobody@school.example', password })
          .expect(401),
      );
      assertPreprincipal(
        'login malformed body',
        await server()
          .post('/auth/web-session/login')
          .set(browser)
          .send({ email: 'not-an-email', password })
          .expect(400),
      );
      assertPreprincipal(
        'login foreign origin',
        await server()
          .post('/auth/web-session/login')
          .set({ ...browser, Origin: 'https://evil.example' })
          .send({ email: 'staff@school.example', password })
          .expect(403),
      );
      providerStub.password.mockRejectedValueOnce(new Error('provider down'));
      assertPreprincipal(
        'login provider unavailable',
        await server()
          .post('/auth/web-session/login')
          .set(browser)
          .send({ email: 'staff@school.example', password })
          .expect(503),
      );

      const session = await signIn();
      const rotated = await server()
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(session.cookie, session.csrf))
        .expect(200);
      assertPreprincipal('refresh success', rotated);
      expect(rotated.body.data.subjectReference).toBe(subjectReference);
      const next = COOKIE_RE.exec(setCookies(rotated)[0])![1];
      const live = {
        cookie: `${BFF_COOKIE}=${next}`,
        csrf: rotated.body.data.csrfToken as string,
      };
      assertPreprincipal(
        'refresh dead handle',
        await server()
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(session.cookie, session.csrf))
          .expect(401),
      );
      assertPreprincipal(
        'refresh without cookie',
        await server()
          .post('/auth/web-session/refresh')
          .set(browser)
          .expect(401),
      );
      assertPreprincipal(
        'refresh without CSRF',
        await server()
          .post('/auth/web-session/refresh')
          .set({ ...browser, Cookie: live.cookie })
          .expect(403),
      );
      assertPreprincipal(
        'refresh cookie plus Bearer',
        await server()
          .post('/auth/web-session/refresh')
          .set(
            cookieHeaders(live.cookie, live.csrf, {
              Authorization: `Bearer ${accessToken()}`,
            }),
          )
          .expect(403),
      );
      assertPreprincipal(
        'logout without CSRF',
        await server()
          .post('/auth/web-session/logout')
          .set({ ...browser, Cookie: live.cookie })
          .expect(403),
      );
      const out = await server()
        .post('/auth/web-session/logout')
        .set(cookieHeaders(live.cookie, live.csrf))
        .expect(204);
      assertPreprincipal('logout success', out);
      expect(out.text).toBe('');
      assertPreprincipal(
        'logout without cookie',
        await server()
          .post('/auth/web-session/logout')
          .set(browser)
          .expect(401),
      );

      const gone = await signIn();
      prisma.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
        status: 'active',
        must_change_password: false,
      });
      assertPreprincipal(
        'refresh tenant link gone',
        await server()
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(gone.cookie, gone.csrf))
          .expect(401),
      );
      expect(walked).toHaveLength(15);
    });

    it('a missing subject-reference key refuses sign-in and refresh with the typed unavailable answer and creates nothing', async () => {
      await build(liveRuntime(), production);
      const session = await signIn();
      await app.close();
      await build(liveRuntime(unkeyed), production);
      const rows = store.rows.size;
      const login = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(503);
      assertPreprincipal('login without key', login);
      expect(login.headers['set-cookie']).toBeUndefined();
      // Refused before any provider call or session write (no orphan session).
      expect(providerStub.password).toHaveBeenCalledTimes(1);
      expect(store.rows.size).toBe(rows);
      const refresh = await request(app.getHttpServer())
        .post('/auth/web-session/refresh')
        .set(cookieHeaders(session.cookie, session.csrf))
        .expect(503);
      assertPreprincipal('refresh without key', refresh);
      expect(refresh.headers['set-cookie']).toBeUndefined();
      // Refused before the handle is claimed: the session is untouched.
      expect(providerStub.refresh).not.toHaveBeenCalled();
      expect(store.rows.get(session.handle)?.state).toBe('ACTIVE');
      expect(login.body.error.code).toBe(refresh.body.error.code);
    });

    it('a missing subject-reference key answers the status read with the registered 503 (code and message), and sign-in and refresh with the same', async () => {
      const registered = releaseAuthorityUnavailable().getResponse() as {
        code: string;
        message: string;
      };
      await build(liveRuntime(), production);
      const session = await signIn();
      await app.close();
      await build(liveRuntime(unkeyed), production);
      const status = await request(app.getHttpServer())
        .get('/auth/web-session/status')
        .set({ ...browser, Cookie: session.cookie })
        .expect(503);
      assertPreprincipal('status without key', status);
      const login = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(503);
      for (const res of [status, login]) {
        expect(res.body.error.code).toBe(registered.code);
        expect(res.body.error.message).toBe(registered.message);
      }
    });

    it('a throttled sign-in answers only the typed refusal', async () => {
      Object.assign(process.env, budgetEnv);
      prisma.$queryRaw.mockImplementation(async (sql: { sql?: string }) =>
        (sql?.sql ?? '').includes('auth_abuse_budgets')
          ? [{ count: 2 }]
          : [{ id: userId }],
      );
      await build(liveRuntime(), production, [], true);
      const res = await request(app.getHttpServer())
        .post('/auth/web-session/login')
        .set(browser)
        .send({ email: 'staff@school.example', password })
        .expect(429);
      assertPreprincipal('login throttled', res);
      expect(providerStub.password).not.toHaveBeenCalled();
    });

    it.each([
      [
        'the tenant link removed from the profile',
        () =>
          prisma.profiles.findUnique.mockResolvedValue({
            tenant_id: null,
            status: 'active',
            must_change_password: false,
          }),
      ],
      [
        'the tenant gone',
        () => prisma.tenants.findUnique.mockResolvedValue(null),
      ],
    ])(
      'refresh with %s is refused and ends the session: server session revoked, cookie cleared',
      async (_name, unlink) => {
        await build(liveRuntime(), production);
        const session = await signIn();
        unlink();
        const res = await request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(session.cookie, session.csrf))
          .expect(401);
        const cleared = setCookies(res);
        expect(cleared).toHaveLength(1);
        expect(cleared[0]).toContain(`${BFF_COOKIE}=;`);
        expect(cleared[0]).toContain('Max-Age=0');
        expect(store.rows.get(session.handle)?.state).toBe('DEAD');
        expect(
          [...store.rows.values()].filter((r) => r.state !== 'DEAD'),
        ).toEqual([]);
        await request(app.getHttpServer())
          .get('/auth/web-session/status')
          .set({ ...browser, Cookie: session.cookie })
          .expect(401);
      },
    );

    it('a refused concurrent refresh that never claimed the handle leaves the winner cookie alone', async () => {
      await build(liveRuntime(), production);
      const session = await signIn();
      const [a, b] = await Promise.all(
        [0, 1].map(() =>
          request(app.getHttpServer())
            .post('/auth/web-session/refresh')
            .set(cookieHeaders(session.cookie, session.csrf)),
        ),
      );
      const loser = a.status === 401 ? a : b;
      expect([a.status, b.status].sort()).toEqual([200, 401]);
      expect(loser.headers['set-cookie']).toBeUndefined();
    });

    it('no log line carries the subject reference (never beside the account id)', async () => {
      const lines: string[] = [];
      const capture =
        () =>
        (...args: unknown[]): void => {
          lines.push(args.map((a) => String(a)).join(' '));
        };
      const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
        (level) =>
          jest.spyOn(Logger.prototype, level).mockImplementation(capture()),
      );
      const consoles = (['log', 'warn', 'error', 'info'] as const).map(
        (level) => jest.spyOn(console, level).mockImplementation(capture()),
      );
      try {
        await build(liveRuntime(), production);
        const session = await signIn();
        await request(app.getHttpServer())
          .get('/auth/web-session/status')
          .set({ ...browser, Cookie: session.cookie })
          .expect(200);
        const rotated = await request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(cookieHeaders(session.cookie, session.csrf))
          .expect(200);
        expect(rotated.body.data.subjectReference).toBe(subjectReference);
        // A suspended account makes the strategy log the account id, so the
        // capture is shown to work on the very path that answered references.
        prisma.profiles.findUnique.mockResolvedValue({
          tenant_id: tenantId,
          status: 'suspended',
          must_change_password: false,
        });
        const next = COOKIE_RE.exec(setCookies(rotated)[0])![1];
        await request(app.getHttpServer())
          .post('/auth/web-session/refresh')
          .set(
            cookieHeaders(
              `${BFF_COOKIE}=${next}`,
              rotated.body.data.csrfToken as string,
            ),
          )
          .expect(401);
      } finally {
        for (const spy of [...spies, ...consoles]) spy.mockRestore();
      }
      expect(lines.some((l) => l.includes(userId))).toBe(true);
      expect(lines.filter((l) => l.includes(subjectReference))).toEqual([]);
    });
  });
});
