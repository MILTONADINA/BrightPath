import { ConfigModule } from '@nestjs/config';
import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Client, Pool } from 'pg';
import request = require('supertest');
import { CacheService } from '../cache/cache.service';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseEnvelopeService } from '../release-authority/release-envelope.service';
import { BffGlobalIntakeGuard } from './bff-global-intake.guard';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { loadBffRuntimeConfig } from './bff-runtime-config.helper';
import { BffWebSessionController } from './bff-web-session.controller';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffWebSessionService } from './bff-web-session.service';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { double } from '../../test/support/test-double';

// AppModule validates production configuration as soon as it is imported.
// Replace only the ConfigModule factory before loading it: each instance below
// is composed from AppModule's own APP_GUARD providers, in its declared order,
// with the real PostgreSQL-backed throttler storage.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');
afterAll(() => configForRoot.mockRestore());
const APP_GUARDS = (
  Reflect.getMetadata('providers', AppModule) as Array<{
    provide?: unknown;
    useClass?: unknown;
  }>
).filter((provider) => provider.provide === APP_GUARD);

/**
 * ADR-005 AUTH-WEB-AC-003/004/005/007 on real PostgreSQL 17 over HTTP.
 *
 * Gate [17]'s owned runner replays the canonical applied schema (baseline +
 * applied ledger + platform service-role grants + the pending BFF migration)
 * into `brightpath_bff_http_template`. Every run copies that template into a
 * fresh, generated database. Two independent Nest applications ("instances")
 * each own a separate pg pool, Prisma client, strategy and runtime over that one
 * database, exactly like two serverless instances. Each instance's global
 * guards are AppModule's own APP_GUARD providers in AppModule's order (release
 * admission, BFF intake, throttler on the shared `rate_limit` table,
 * subscription, forced password, MFA), and Express trusts exactly one proxy hop
 * as in production, so every test owns a distinct client address. The
 * identity provider is a
 * controllable transport double: it is the barrier that holds a refresh between
 * its durable claim and its finalization. This is not browser, Vercel routing
 * or real-provider evidence.
 */
const TEMPLATE = 'brightpath_bff_http_template';
const ADMIN_DATABASE = 'brightpath_bff_http_test';

function fixtureUrl(raw = process.env.BFF_HTTP_TEST_DATABASE_URL): URL {
  if (!raw) throw new Error('BFF_HTTP_TEST_DATABASE_URL is required');
  const url = new URL(raw);
  if (
    url.search !== '' ||
    url.hash !== '' ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.pathname !== `/${ADMIN_DATABASE}`
  ) {
    throw new Error(
      'A dedicated local BFF HTTP PostgreSQL fixture is required',
    );
  }
  return url;
}

describe('BFF HTTP PostgreSQL admission only — not database conformance', () => {
  it('refuses missing, remote or option-overridden addresses without connecting', () => {
    const local = `postgresql://proof:fixture@127.0.0.1:5432/${ADMIN_DATABASE}`;
    expect(fixtureUrl(local).hostname).toBe('127.0.0.1');
    expect(() => fixtureUrl('')).toThrow(
      'BFF_HTTP_TEST_DATABASE_URL is required',
    );
    for (const value of [
      local + '?host=remote.invalid',
      local + '?options=-c%20role%3Dpostgres',
      local + '#fragment',
      local.replace('127.0.0.1', 'remote.invalid'),
      local.replace(ADMIN_DATABASE, TEMPLATE),
      local.replace(ADMIN_DATABASE, 'postgres'),
      local.replace('postgresql:', 'https:'),
    ]) {
      expect(() => fixtureUrl(value)).toThrow(
        'A dedicated local BFF HTTP PostgreSQL fixture is required',
      );
    }
  });
});

// Gate [17] owns the database and independently floors every real case.
const describePg = process.env.BFF_HTTP_TEST_DATABASE_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

const ORIGIN = 'https://portal.brightpath.example';
const PROVIDER = 'https://identity.brightpath.example';
const SECRET = 'isolated-pg-http-jwt-test-key-not-production';
const PASSWORD = 'correct horse battery staple';
const effects: string[] = [];

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
}
function deferred(): Deferred {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

interface ProviderSession {
  userId: string;
  email: string;
  sessionId: string;
  used: boolean;
}

/** Supabase /auth/v1/token double. Issued tokens are canaries: no browser
 * response, header or durable plaintext column may ever contain them. */
class ProviderDouble {
  readonly accounts = new Map<string, string>();
  readonly sessions = new Map<string, ProviderSession>();
  readonly issued: string[] = [];
  grants: string[] = [];
  reused: string[] = [];
  accessTtlSeconds = 300;
  failRefresh = false;
  hold: Deferred | null = null;
  entered: Deferred | null = null;

  reset(): void {
    this.grants = [];
    this.reused = [];
    this.accessTtlSeconds = 300;
    this.failRefresh = false;
    this.hold = null;
    this.entered = null;
  }

  refreshCalls(): number {
    return this.grants.filter((grant) => grant === 'refresh_token').length;
  }

  private json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  private issue(session: ProviderSession): Response {
    const now = Math.floor(Date.now() / 1000);
    const accessToken = sign(
      {
        sub: session.userId,
        role: 'authenticated',
        session_id: session.sessionId,
        email: session.email,
        iat: now - 5,
        exp: now + this.accessTtlSeconds,
      },
      SECRET,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${PROVIDER}/auth/v1`,
      },
    );
    const refreshToken = `provider-refresh-canary-${randomUUID()}`;
    this.sessions.set(refreshToken, { ...session, used: false });
    this.issued.push(accessToken, refreshToken);
    return this.json({
      token_type: 'bearer',
      access_token: accessToken,
      refresh_token: refreshToken,
      user: { id: session.userId, email: session.email },
    });
  }

  readonly transport = async (
    input: string | URL | globalThis.Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    if (url.origin !== PROVIDER || url.pathname !== '/auth/v1/token')
      throw new Error('unexpected provider URL');
    const grant = url.searchParams.get('grant_type') ?? '';
    this.grants.push(grant);
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    if (grant === 'refresh_token') {
      this.entered?.resolve();
      if (this.hold) await this.hold.promise;
      if (this.failRefresh) throw new Error('connection reset');
      const session = this.sessions.get(body.refresh_token);
      if (!session) return this.json({ error: 'invalid_grant' }, 400);
      if (session.used) {
        this.reused.push(body.refresh_token);
        return this.json({ error: 'invalid_grant' }, 400);
      }
      session.used = true;
      return this.issue(session);
    }
    if (grant === 'password') {
      const userId = this.accounts.get(body.email);
      if (!userId || body.password !== PASSWORD)
        return this.json(
          {
            error: 'invalid_grant',
            error_description: 'Invalid login credentials',
          },
          400,
        );
      return this.issue({
        userId,
        email: body.email,
        sessionId: randomUUID(),
        used: false,
      });
    }
    throw new Error('unexpected grant');
  };
}

@Controller('bff-pg-fixture')
@UseGuards(SupabaseGuard)
class FixtureController {
  @Get('principal')
  principal(@Req() req: Request) {
    const user = double<{ sub: string; tenant_id: string }>(req.user);
    return { userId: user.sub, tenantId: user.tenant_id };
  }

  @Post('effect')
  effect(@Req() req: Request) {
    effects.push(double<{ sub: string }>(req.user).sub);
    return { ok: true };
  }

  @Get('metered')
  @Throttle({ long: { ttl: 60000, limit: 2 } })
  metered(@Req() req: Request) {
    return { userId: double<{ sub: string }>(req.user).sub };
  }
}

interface Instance {
  name: string;
  pool: Pool;
  prisma: PrismaClient;
  app: INestApplication;
  runtime: BffWebSessionRuntime;
  /** Each instance listens once on its own loopback port, like a real one. */
  url: string;
}

interface Account {
  userId: string;
  tenantId: string;
  email: string;
  /** auth.users.email_confirmed_at as seeded (the provider's own row). */
  confirmedAt: Date;
}

describePg('ADR-005 web session endpoints over HTTP on real PostgreSQL', () => {
  const database = `brightpath_bff_http_${randomUUID().replaceAll('-', '')}`;
  const provider = new ProviderDouble();
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };
  const config = loadBffRuntimeConfig({
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_PORTAL_ORIGIN: ORIGIN,
    SUPABASE_URL: PROVIDER,
    BFF_PROVIDER_API_KEY: 'isolated-publishable-key',
    BFF_PROVIDER_TIMEOUT_MS: '5000',
    BFF_SESSION_ACTIVE_KEY_ID: 'pg1',
    BFF_SESSION_KEYS: `pg1:${randomBytes(32).toString('base64url')}:${randomBytes(32).toString('base64url')}`,
    BFF_SESSION_IDLE_SECONDS: '600',
    BFF_SESSION_ABSOLUTE_SECONDS: '3600',
    BFF_LOGIN_ATTEMPT_SECONDS: '30',
    BFF_REFRESH_ATTEMPT_SECONDS: '10',
  });
  let admin: Client;
  let owner: Client;
  // pg_stat_activity is snapshotted per transaction; the lock barrier is
  // observed from a separate connection that never opens one.
  let monitor: Client;
  let created = false;
  let a: Instance;
  let b: Instance;

  // Per-test client address (trusted one-hop X-Forwarded-For): IP-keyed
  // ceremony budgets never leak between tests, as between real clients.
  let clientIp = '198.51.100.0';
  let ipSequence = 0;
  const browserHeaders = () => ({
    Origin: ORIGIN,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
    'X-Forwarded-For': clientIp,
  });
  const withCookie = (handle: string) => ({
    ...browserHeaders(),
    Cookie: `${BFF_COOKIE}=${handle}`,
  });
  const csrfOf = (handle: string) =>
    a.runtime.components!.policy.csrfToken(handle);
  const withCsrf = (handle: string, csrf = csrfOf(handle)) => ({
    ...withCookie(handle),
    'X-BP-CSRF': csrf,
  });
  const http = (instance: Instance) => request(instance.url);
  const setCookies = (res: request.Response): string[] => {
    const header = res.headers['set-cookie'] as unknown;
    if (header === undefined) return [];
    return Array.isArray(header) ? (header as string[]) : [String(header)];
  };
  const cookieOf = (res: request.Response): string => {
    const line = setCookies(res).find((c) => c.startsWith(`${BFF_COOKIE}=`));
    expect(line).toBeDefined();
    return (line as string).split(';')[0].slice(BFF_COOKIE.length + 1);
  };
  const login = (instance: Instance, account: Account, extra = {}) =>
    http(instance)
      .post('/auth/web-session/login')
      .set({ ...browserHeaders(), ...extra })
      .send({ email: account.email, password: PASSWORD });
  const current = (instance: Instance, handle: string) =>
    http(instance).get('/auth/web-session/current').set(withCookie(handle));
  const refresh = (instance: Instance, handle: string) =>
    http(instance).post('/auth/web-session/refresh').set(withCsrf(handle));
  const logout = (instance: Instance, handle: string) =>
    http(instance).post('/auth/web-session/logout').set(withCsrf(handle));

  async function sessionRow(userId: string) {
    const rows = await owner.query<{
      id: string;
      state: string;
      generation: number;
      handle_hash: string;
      credential_envelope: string | null;
      terminal_at: Date | null;
    }>(
      `SELECT id,state,generation,handle_hash,credential_envelope,terminal_at
         FROM public.bff_sessions WHERE user_id=$1 ORDER BY created_at`,
      [userId],
    );
    return rows.rows;
  }
  async function events(userId: string): Promise<string[]> {
    const rows = await owner.query<{ kind: string }>(
      `SELECT kind FROM public.bff_session_events WHERE user_id=$1
         ORDER BY created_at`,
      [userId],
    );
    return rows.rows.map((row) => row.kind);
  }
  async function historyCount(sessionId: string): Promise<number> {
    const rows = await owner.query<{ count: string }>(
      'SELECT count(*) FROM public.bff_session_handle_history WHERE session_id=$1',
      [sessionId],
    );
    return Number(rows.rows[0].count);
  }
  /** Provider tokens never leave server custody: not in any HTTP body or header
   * and not in any plaintext BFF column (the envelope is AES-GCM ciphertext). */
  async function assertNoCanaryEscaped(
    responses: request.Response[],
  ): Promise<void> {
    const browserVisible = JSON.stringify(
      responses.map((res) => ({ body: res.body, headers: res.headers })),
    );
    const stored = JSON.stringify(
      (
        await owner.query(
          `SELECT s.*, h.handle_hash AS history_hash
             FROM public.bff_sessions s
             LEFT JOIN public.bff_session_handle_history h ON h.session_id=s.id`,
        )
      ).rows,
    );
    for (const canary of provider.issued) {
      expect(browserVisible).not.toContain(canary);
      expect(stored).not.toContain(canary);
    }
    expect(browserVisible).not.toContain('provider-refresh-canary');
    expect(stored).not.toContain('provider-refresh-canary');
  }

  async function seedAccount(): Promise<Account> {
    const account: Account = {
      userId: randomUUID(),
      tenantId: randomUUID(),
      email: `teacher-${randomUUID().slice(0, 8)}@school.example`,
      confirmedAt: new Date('2026-09-01T08:00:00.000Z'),
    };
    await owner.query(
      `INSERT INTO auth.users(id,email,is_anonymous,is_sso_user,email_confirmed_at)
         VALUES($1,$2,false,false,$3)`,
      [account.userId, account.email, account.confirmedAt],
    );
    await owner.query(
      `INSERT INTO public.tenants(id,name,type,slug,country_code,status,is_active)
         VALUES($1,'BFF Proof School','school',$2,'KE','active',true)`,
      [account.tenantId, `bff-proof-${account.tenantId}`],
    );
    await owner.query(
      `INSERT INTO public.profiles(id,tenant_id,email,status,must_change_password)
         VALUES($1,$2,$3,'active',false)`,
      [account.userId, account.tenantId, account.email],
    );
    await owner.query(
      `INSERT INTO public.tenant_subscription(tenant_id,status) VALUES($1,'active')`,
      [account.tenantId],
    );
    await owner.query(
      `INSERT INTO public.tenant_security_settings(tenant_id,require_mfa) VALUES($1,false)`,
      [account.tenantId],
    );
    provider.accounts.set(account.email, account.userId);
    return account;
  }

  async function backendWait(applicationName: string): Promise<number> {
    for (let poll = 0; poll < 500; poll++) {
      const rows = await monitor.query<{ pid: number }>(
        `SELECT pid FROM pg_stat_activity
          WHERE datname=$1 AND application_name=$2 AND wait_event_type='Lock'`,
        [database, applicationName],
      );
      if (rows.rowCount === 1) return rows.rows[0].pid;
      await pause(10);
    }
    throw new Error(`Expected ${applicationName} to wait on a row lock`);
  }

  async function instance(name: string, url: URL): Promise<Instance> {
    const pool = new Pool({
      connectionString: url.toString(),
      options: '-c role=service_role',
      application_name: `bff-http-${name}`,
      max: 4,
    });
    const prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
    const db = double<PrismaService>(prisma);
    const strategy = new SupabaseStrategy(db);
    const runtime = BffWebSessionRuntime.fromConfig(
      config!,
      db,
      strategy,
      double<typeof fetch>(provider.transport),
    );
    // Never cache: a subscription change must be visible at the next request.
    const cache = {
      isAvailable: () => true,
      get: () => Promise.resolve(null),
      set: () => Promise.resolve(undefined),
    };
    // ReleaseAdmissionGuard delegates to the stage-one release envelope
    // (INV-AUTHZ-032). This HTTP proof runs in an unrestricted runtime, where
    // the guard admits before it reads the envelope, so the envelope is a double
    // that fails the case if it is ever consulted.
    const releaseEnvelope = {
      precheck: () => {
        throw new Error('the release envelope must not be consulted here');
      },
      admitAtIngress: () =>
        Promise.reject(
          new Error('the release envelope must not be consulted here'),
        ),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        ThrottlerModule.forRoot({
          // Generous instance-wide windows; per-route @Throttle budgets
          // (ceremonies, the metered fixture) remain the real ones.
          throttlers: [
            { name: 'short', ttl: 1000, limit: 1000 },
            { name: 'medium', ttl: 10000, limit: 1000 },
            { name: 'long', ttl: 60000, limit: 1000 },
          ],
          storage: new PostgresThrottlerStorage(db),
        }),
      ],
      controllers: [BffWebSessionController, FixtureController],
      providers: [
        ...(APP_GUARDS as never[]),
        { provide: SupabaseStrategy, useValue: strategy },
        { provide: BffWebSessionRuntime, useValue: runtime },
        { provide: PrismaService, useValue: db },
        { provide: CacheService, useValue: cache },
        { provide: ReleaseEnvelopeService, useValue: releaseEnvelope },
        BffWebSessionService,
      ],
    }).compile();
    const app = moduleRef.createNestApplication({ logger: false });
    (
      app.getHttpAdapter().getInstance() as {
        set: (key: string, value: unknown) => void;
      }
    ).set('trust proxy', 1);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0, '127.0.0.1');
    const address = (
      app.getHttpServer() as { address: () => AddressInfo }
    ).address();
    return {
      name,
      pool,
      prisma,
      app,
      runtime,
      url: `http://127.0.0.1:${address.port}`,
    };
  }

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    expect(config).not.toBeNull();
    const base = fixtureUrl();
    admin = new Client({ connectionString: base.toString() });
    await admin.connect();
    const template = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname=$1',
      [TEMPLATE],
    );
    expect(template.rowCount).toBe(1);
    // Generated here, never supplied by configuration or a fixture.
    await admin.query(`CREATE DATABASE "${database}" TEMPLATE "${TEMPLATE}"`);
    created = true;
    const url = new URL(base.toString());
    url.pathname = `/${database}`;
    owner = new Client({ connectionString: url.toString() });
    monitor = new Client({ connectionString: url.toString() });
    await Promise.all([owner.connect(), monitor.connect()]);
    expect(
      Math.trunc(
        Number(
          (await owner.query('SHOW server_version_num')).rows[0]
            .server_version_num,
        ) / 10000,
      ),
    ).toBe(17);
    const objects = await owner.query<{ name: string | null }>(
      `SELECT to_regclass(n) AS name FROM unnest($1::text[]) AS n`,
      [
        [
          'public.bff_sessions',
          'public.bff_session_events',
          'public.profiles',
          'public.tenants',
          'public.user_sessions',
          'public.tenant_subscription',
          'public.tenant_security_settings',
          'public.rate_limit',
          'auth.users',
        ],
      ],
    );
    expect(objects.rows.every((row) => row.name !== null)).toBe(true);
    expect(
      (
        await owner.query(
          "SELECT rolbypassrls FROM pg_roles WHERE rolname='service_role'",
        )
      ).rows[0].rolbypassrls,
    ).toBe(true);
    expect(APP_GUARDS.map((guard) => guard.useClass)).toContain(
      BffGlobalIntakeGuard,
    );
    a = await instance('a', url);
    b = await instance('b', url);
  });

  afterAll(async () => {
    for (const item of [a, b].filter(Boolean)) {
      await item.app.close();
      await item.prisma.$disconnect();
      await item.pool.end();
    }
    if (owner) await owner.end();
    if (monitor) await monitor.end();
    if (created) await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    if (admin) await admin.end();
    if (previous.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = previous.secret;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
  });

  beforeEach(() => {
    provider.reset();
    effects.length = 0;
    clientIp = `198.51.100.${++ipSequence}`;
  });

  it('creates on one instance, admits the same cookie on the other, and stores only a keyed hash and ciphertext', async () => {
    const account = await seedAccount();
    const signedIn = await login(a, account).expect(200);
    const handle = cookieOf(signedIn);
    expect(signedIn.body.principal).toEqual({
      userId: account.userId,
      email: account.email,
      tenantId: account.tenantId,
      scope: 'tenant',
      mustChangePassword: false,
      emailConfirmedAt: account.confirmedAt.toISOString(),
    });
    const read = await current(b, handle).expect(200);
    expect(read.body.principal.userId).toBe(account.userId);
    expect(read.body.principal.emailConfirmedAt).toBe(
      account.confirmedAt.toISOString(),
    );
    expect(read.body.csrfToken).toBe(signedIn.body.csrfToken);
    // INV-SEC-028: the provider's own row is read live, never cached; an
    // unconfirmed account projects null so the portal gate still applies.
    await owner.query(
      'UPDATE auth.users SET email_confirmed_at=NULL WHERE id=$1',
      [account.userId],
    );
    expect(
      (await current(a, handle).expect(200)).body.principal.emailConfirmedAt,
    ).toBeNull();
    const principal = await http(b)
      .get('/bff-pg-fixture/principal')
      .set(withCookie(handle))
      .expect(200);
    expect(principal.body).toEqual({
      userId: account.userId,
      tenantId: account.tenantId,
    });
    await http(a)
      .post('/bff-pg-fixture/effect')
      .set(withCsrf(handle, read.body.csrfToken))
      .send({})
      .expect(201);
    expect(effects).toEqual([account.userId]);
    const [row] = await sessionRow(account.userId);
    expect(row.state).toBe('ACTIVE');
    expect(row.generation).toBe(0);
    expect(row.handle_hash).toMatch(/^pg1\.[0-9a-f]{64}$/);
    expect(row.handle_hash).not.toContain(handle.split('.')[1]);
    expect(await events(account.userId)).toEqual(['CREATED']);
    await assertNoCanaryEscaped([signedIn, read, principal]);
  });

  it('keeps unknown-identity and wrong-password failures identical, cookie-free and session-free', async () => {
    const account = await seedAccount();
    const unknown = await http(a)
      .post('/auth/web-session/login')
      .set(browserHeaders())
      .send({ email: 'nobody@school.example', password: PASSWORD })
      .expect(401);
    expect(provider.grants).toEqual([]);
    const wrong = await http(b)
      .post('/auth/web-session/login')
      .set(browserHeaders())
      .send({ email: account.email, password: 'not the password' })
      .expect(401);
    expect(provider.grants).toEqual(['password']);
    expect(wrong.body).toEqual(unknown.body);
    expect(setCookies(unknown)).toEqual([]);
    expect(setCookies(wrong)).toEqual([]);
    expect(await sessionRow(account.userId)).toEqual([]);
    // The durable attempt was captured before provider I/O and never consumed.
    const attempts = await owner.query(
      'SELECT consumed_at FROM public.bff_login_attempts WHERE user_id=$1',
      [account.userId],
    );
    expect(attempts.rows).toEqual([{ consumed_at: null }]);
  });

  it('refreshes on the other instance after the stored access token expired and retires the old handle', async () => {
    const account = await seedAccount();
    // exp is whole seconds: a 3 s token is valid for at least 2 s after issue.
    provider.accessTtlSeconds = 3;
    const handle = cookieOf(await login(a, account).expect(200));
    provider.accessTtlSeconds = 300;
    await pause(3200);
    await current(a, handle).expect(401);
    // A reloaded tab re-obtains the CSRF value from the cookie alone.
    const probe = await http(b)
      .get('/auth/web-session/csrf')
      .set(withCookie(handle))
      .expect(200);
    const refreshed = await http(b)
      .post('/auth/web-session/refresh')
      .set(withCsrf(handle, probe.body.csrfToken))
      .expect(200);
    const rotated = cookieOf(refreshed);
    expect(rotated).not.toBe(handle);
    expect(provider.refreshCalls()).toBe(1);
    await current(a, rotated).expect(200);
    await current(b, rotated).expect(200);
    await current(a, handle).expect(401);
    await current(b, handle).expect(401);
    await refresh(a, handle).expect(401);
    expect(provider.refreshCalls()).toBe(1);
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({ state: 'ACTIVE', generation: 1 });
    expect(await historyCount(row.id)).toBe(2);
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REFRESHED',
    ]);
    expect(provider.reused).toEqual([]);
    await assertNoCanaryEscaped([probe, refreshed]);
  });

  it('admits exactly one concurrent refresh across instances with one provider exchange', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    const results = await Promise.all([refresh(a, handle), refresh(b, handle)]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 401]);
    expect(provider.refreshCalls()).toBe(1);
    const loser = results.find((res) => res.status === 401)!;
    expect(setCookies(loser)).toEqual([]);
    const rotated = cookieOf(results.find((res) => res.status === 200)!);
    await current(a, rotated).expect(200);
    await current(b, rotated).expect(200);
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({ state: 'ACTIVE', generation: 1 });
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REFRESHED',
    ]);
  });

  it('revoke-first order: logout committing during provider I/O defeats the late finalization', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    provider.hold = deferred();
    provider.entered = deferred();
    const pending = refresh(a, handle).then((res) => res);
    await provider.entered.promise;
    // The durable claim committed before provider I/O; it never authenticates.
    expect((await sessionRow(account.userId))[0].state).toBe('REFRESHING');
    await current(b, handle).expect(401);
    const out = await logout(b, handle).expect(204);
    const [revoked] = await sessionRow(account.userId);
    expect(revoked).toMatchObject({
      state: 'REVOKED',
      generation: 0,
      credential_envelope: null,
    });
    provider.hold.resolve();
    const late = await pending;
    expect(late.status).toBe(401);
    expect(setCookies(late)).toEqual([]);
    expect(setCookies(out)[0]).toMatch(new RegExp(`^${BFF_COOKIE}=; Path=/;`));
    await current(a, handle).expect(401);
    await current(b, handle).expect(401);
    await refresh(b, handle).expect(401);
    expect(provider.refreshCalls()).toBe(1);
    const [final] = await sessionRow(account.userId);
    expect(final).toMatchObject({
      state: 'REVOKED',
      generation: 0,
      credential_envelope: null,
    });
    expect(final.terminal_at).not.toBeNull();
    expect(await historyCount(final.id)).toBe(1);
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REVOKED',
    ]);
  });

  it('finalize-first order (sequential): a rotated session is still revoked through its historical handle', async () => {
    const account = await seedAccount();
    const original = cookieOf(await login(a, account).expect(200));
    const rotated = cookieOf(await refresh(a, original).expect(200));
    await logout(b, original).expect(204);
    for (const handle of [original, rotated]) {
      await current(a, handle).expect(401);
      await current(b, handle).expect(401);
      await refresh(a, handle).expect(401);
      await http(b)
        .post('/bff-pg-fixture/effect')
        .set(withCsrf(handle))
        .send({})
        .expect(401);
    }
    expect(effects).toEqual([]);
    expect(provider.refreshCalls()).toBe(1);
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({
      state: 'REVOKED',
      generation: 1,
      credential_envelope: null,
    });
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REFRESHED',
      'REVOKED',
    ]);
  });

  it('finalize-first order (concurrent): finalization queued ahead of logout on the principal lock commits first, then is revoked', async () => {
    const account = await seedAccount();
    const original = cookieOf(await login(a, account).expect(200));
    provider.hold = deferred();
    provider.entered = deferred();
    const pendingRefresh = refresh(a, original).then((res) => res);
    await provider.entered.promise;
    await owner.query('BEGIN');
    let committed = false;
    try {
      await owner.query(
        'SELECT 1 FROM public.bff_session_principals WHERE user_id=$1 FOR UPDATE',
        [account.userId],
      );
      provider.hold.resolve();
      const finishPid = await backendWait('bff-http-a');
      const pendingLogout = logout(b, original).then((res) => res);
      const logoutPid = await backendWait('bff-http-b');
      // FIFO row-lock queue: logout waits behind the queued finalization.
      const blockers = await monitor.query<{ blockers: number[] }>(
        'SELECT pg_blocking_pids($1::integer) AS blockers',
        [logoutPid],
      );
      expect(blockers.rows[0].blockers).toContain(finishPid);
      await owner.query('COMMIT');
      committed = true;
      const [refreshResult, logoutResult] = await Promise.all([
        pendingRefresh,
        pendingLogout,
      ]);
      expect(logoutResult.status).toBe(204);
      // The refresh response races only its post-commit principal read; both
      // outcomes are safe and neither leaves a usable handle.
      expect([200, 401]).toContain(refreshResult.status);
      const issued = setCookies(refreshResult).filter((c) =>
        c.startsWith(`${BFF_COOKIE}=v`),
      );
      const candidates = [original];
      if (refreshResult.status === 200)
        candidates.push(cookieOf(refreshResult));
      else expect(issued).toEqual([]);
      for (const handle of candidates) {
        await current(a, handle).expect(401);
        await current(b, handle).expect(401);
      }
    } finally {
      if (!committed) await owner.query('ROLLBACK');
    }
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({
      state: 'REVOKED',
      generation: 1,
      credential_envelope: null,
    });
    expect(await historyCount(row.id)).toBe(2);
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REFRESHED',
      'REVOKED',
    ]);
    expect(provider.refreshCalls()).toBe(1);
  });

  it('fences a lost provider refresh durably as REAUTH_REQUIRED and never retries it', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    provider.failRefresh = true;
    const failed = await refresh(b, handle).expect(503);
    expect(setCookies(failed)).toEqual([]);
    expect(provider.refreshCalls()).toBe(1);
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({
      state: 'REAUTH_REQUIRED',
      credential_envelope: null,
    });
    provider.failRefresh = false;
    await refresh(a, handle).expect(401);
    await current(a, handle).expect(401);
    expect(provider.refreshCalls()).toBe(1);
    expect(await events(account.userId)).toEqual([
      'CREATED',
      'REFRESH_CLAIMED',
      'REAUTH_REQUIRED',
    ]);
  });

  it('refuses stale CSRF, a foreign origin and cookie-plus-Bearer before any durable transition', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    const bearer = provider.issued[0];
    for (const headers of [
      withCsrf(handle, 'A'.repeat(43)),
      { ...withCsrf(handle), Origin: 'https://evil.example' },
      { ...withCsrf(handle), Authorization: `Bearer ${bearer}` },
      withCookie(handle),
    ]) {
      await http(b).post('/auth/web-session/refresh').set(headers).expect(403);
      await http(a).post('/auth/web-session/logout').set(headers).expect(403);
      await http(b)
        .post('/bff-pg-fixture/effect')
        .set(headers)
        .send({})
        .expect(403);
    }
    expect(effects).toEqual([]);
    expect(provider.refreshCalls()).toBe(0);
    const [row] = await sessionRow(account.userId);
    expect(row).toMatchObject({ state: 'ACTIVE', generation: 0 });
    expect(await events(account.userId)).toEqual(['CREATED']);
  });

  it('enforces live password, subscription, MFA, account and tenant rows at the next protected boundary', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    const effect = (instance: Instance) =>
      http(instance)
        .post('/bff-pg-fixture/effect')
        .set(withCsrf(handle))
        .send({});

    await owner.query(
      'UPDATE public.profiles SET must_change_password=true WHERE id=$1',
      [account.userId],
    );
    const forced = await effect(b).expect(403);
    expect(JSON.stringify(forced.body)).toContain('FORCE_PASSWORD_CHANGE');
    expect(
      (await current(a, handle).expect(200)).body.principal.mustChangePassword,
    ).toBe(true);
    await owner.query(
      'UPDATE public.profiles SET must_change_password=false WHERE id=$1',
      [account.userId],
    );

    await owner.query(
      "UPDATE public.tenant_subscription SET status='expired' WHERE tenant_id=$1",
      [account.tenantId],
    );
    await effect(a).expect(402);
    await owner.query(
      "UPDATE public.tenant_subscription SET status='active' WHERE tenant_id=$1",
      [account.tenantId],
    );

    await owner.query(
      'UPDATE public.tenant_security_settings SET require_mfa=true WHERE tenant_id=$1',
      [account.tenantId],
    );
    const mfa = await effect(b).expect(403);
    expect(JSON.stringify(mfa.body)).toContain('MFA_REQUIRED');
    await owner.query(
      'UPDATE public.tenant_security_settings SET require_mfa=false WHERE tenant_id=$1',
      [account.tenantId],
    );
    await effect(a).expect(201);
    expect(effects).toEqual([account.userId]);

    await owner.query(
      "UPDATE public.profiles SET status='suspended' WHERE id=$1",
      [account.userId],
    );
    await current(b, handle).expect(401);
    await effect(a).expect(401);
    await owner.query(
      "UPDATE public.profiles SET status='active' WHERE id=$1",
      [account.userId],
    );
    await owner.query('UPDATE public.tenants SET is_active=false WHERE id=$1', [
      account.tenantId,
    ]);
    await current(a, handle).expect(401);
    await effect(b).expect(401);
    expect(effects).toEqual([account.userId]);
  });

  it('never authenticates a stolen stored digest or a guessed handle', async () => {
    const account = await seedAccount();
    cookieOf(await login(a, account).expect(200));
    const [row] = await sessionRow(account.userId);
    // The stored keyed digest is not a credential and does not even parse.
    await current(a, row.handle_hash).expect(403);
    await http(b)
      .get('/bff-pg-fixture/principal')
      .set(withCookie(row.handle_hash))
      .expect(403);
    const guessed = `pg1.${randomBytes(32).toString('base64url')}`;
    await current(b, guessed).expect(401);
    await http(a)
      .get('/bff-pg-fixture/principal')
      .set(withCookie(guessed))
      .expect(401);
    await refresh(a, guessed).expect(401);
    expect(provider.refreshCalls()).toBe(0);
    expect((await sessionRow(account.userId))[0].state).toBe('ACTIVE');
  });

  it('meters one cookie principal across both instances through the shared PostgreSQL limiter', async () => {
    const first = await seedAccount();
    const second = await seedAccount();
    const firstHandle = cookieOf(await login(a, first).expect(200));
    const secondHandle = cookieOf(await login(b, second).expect(200));
    const metered = (instance: Instance, handle: string) =>
      http(instance).get('/bff-pg-fixture/metered').set(withCookie(handle));
    // One principal, one budget, wherever its requests land.
    await metered(a, firstHandle).expect(200);
    await metered(b, firstHandle).expect(200);
    await metered(a, firstHandle).expect(429);
    await metered(b, firstHandle).expect(429);
    // Same shared-NAT address, different principal: an independent budget.
    const other = await metered(a, secondHandle).expect(200);
    expect(other.body).toEqual({ userId: second.userId });
    await metered(b, secondHandle).expect(200);
    await metered(a, secondHandle).expect(429);
    const counters = await owner.query<{ count: string }>(
      "SELECT count(*) FROM public.rate_limit WHERE identifier LIKE 'thr:long:%'",
    );
    expect(Number(counters.rows[0].count)).toBeGreaterThan(0);
  });

  it('validates cookie traffic without writing: refused excess leaves the device-session row untouched until refresh records it', async () => {
    const account = await seedAccount();
    const handle = cookieOf(await login(a, account).expect(200));
    const deviceSessions = async () =>
      (
        await owner.query<{ last_active_at: Date; expires_at: Date }>(
          `SELECT last_active_at,expires_at FROM public.user_sessions
            WHERE user_id=$1`,
          [account.userId],
        )
      ).rows;
    // Login recorded the provider session exactly once (INV-SEC-027).
    const recorded = await deviceSessions();
    expect(recorded).toHaveLength(1);
    const metered = (instance: Instance) =>
      http(instance).get('/bff-pg-fixture/metered').set(withCookie(handle));
    await metered(a).expect(200);
    await metered(b).expect(200);
    for (let attempt = 0; attempt < 5; attempt += 1)
      await metered(attempt % 2 ? a : b).expect(429);
    await current(b, handle).expect(200);
    await http(a)
      .post('/bff-pg-fixture/effect')
      .set(withCsrf(handle))
      .send({})
      .expect(201);
    // Neither admitted nor refused cookie requests wrote the row.
    expect(await deviceSessions()).toEqual(recorded);
    // Refresh re-records the same provider session.
    await refresh(b, handle).expect(200);
    const refreshed = await deviceSessions();
    expect(refreshed).toHaveLength(1);
    expect(refreshed[0].last_active_at.getTime()).toBeGreaterThan(
      recorded[0].last_active_at.getTime(),
    );
  });

  it('replaces a presented stale cookie on login and revokes the replaced session durably', async () => {
    const account = await seedAccount();
    const stale = cookieOf(await login(a, account).expect(200));
    const fresh = cookieOf(
      await login(b, account, { Cookie: `${BFF_COOKIE}=${stale}` }).expect(200),
    );
    expect(fresh).not.toBe(stale);
    await current(a, stale).expect(401);
    await current(a, fresh).expect(200);
    const rows = await sessionRow(account.userId);
    expect(rows.map((row) => row.state)).toEqual(['REVOKED', 'ACTIVE']);
    expect(rows[0].credential_envelope).toBeNull();
  });
});
