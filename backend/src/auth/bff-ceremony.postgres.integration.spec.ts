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
import { ThrottlerModule } from '@nestjs/throttler';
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
import { ReleaseEnvelopeService } from '../release-authority/release-envelope.service';
import { PrismaService } from '../prisma/prisma.service';
import { pinSessionTimeZoneToUtc } from '../prisma/session-timezone.helper';
import { SecuritySessionsService } from '../security/security-sessions.service';
import { OnboardingInvitationAcceptanceService } from '../onboarding/onboarding-invitation-acceptance.service';
import { InvitationCeremonyController } from '../onboarding/invitation-ceremony.controller';
import { InvitationCeremonyService } from '../onboarding/invitation-ceremony.service';
import {
  CaptureMailAdapter,
  capturedToken,
} from '../transactional-mail/adapters/capture-mail.adapter';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import { AccountSetupService } from './account-setup.service';
import { BffCeremonyController } from './bff-ceremony.controller';
import { BffCeremonyRuntime } from './bff-ceremony.runtime';
import { BffCeremonyService } from './bff-ceremony.service';
import {
  PrismaCeremonyIdentityDirectory,
  type CeremonyCreateInput,
  type CeremonyCreateOutcome,
  type CeremonyIdentityAdmin,
  type CeremonyPasswordOutcome,
} from './bff-ceremony-identity.helper';
import { loadBffCeremonyConfig } from './bff-ceremony-config.helper';
import { BffGlobalIntakeGuard } from './bff-global-intake.guard';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { loadBffRuntimeConfig } from './bff-runtime-config.helper';
import { BffWebSessionController } from './bff-web-session.controller';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffWebSessionService } from './bff-web-session.service';
import { RecentReauthGuard } from './recent-reauth.guard';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { double } from '../../test/support/test-double';

// AppModule validates production configuration as soon as it is imported.
// Replace only the ConfigModule factory before loading it, then compose every
// instance from AppModule's OWN global guards in AppModule's order.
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
 * INV-SEC-030 on real PostgreSQL 17 over HTTP.
 *
 * Gate [17]'s owned runner replays the canonical applied schema (baseline +
 * applied ledger + platform service-role grants + the pending BFF session and
 * ceremony migrations) into `brightpath_bff_http_template`. Every run copies
 * that template into a fresh, generated database. Two independent Nest
 * applications ("instances") each own a separate pg pool, Prisma client,
 * strategy, session runtime and ceremony runtime over that one database, like
 * two serverless instances, each composed from AppModule's own global guards.
 * The identity provider is a transport + admin double that mutates the REAL
 * auth.users rows; mail goes to the capture adapter. This is not browser,
 * Vercel routing or real-provider evidence.
 */
const TEMPLATE = 'brightpath_bff_http_template';
const ADMIN_DATABASE = 'brightpath_bff_ceremony_test';

function fixtureUrl(raw = process.env.BFF_CEREMONY_TEST_DATABASE_URL): URL {
  if (!raw) throw new Error('BFF_CEREMONY_TEST_DATABASE_URL is required');
  const url = new URL(raw);
  if (
    url.search !== '' ||
    url.hash !== '' ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.pathname !== `/${ADMIN_DATABASE}`
  ) {
    throw new Error(
      'A dedicated local ceremony PostgreSQL fixture is required',
    );
  }
  return url;
}

describe('ceremony HTTP PostgreSQL admission only — not database conformance', () => {
  it('refuses missing, remote or option-overridden addresses without connecting', () => {
    const local = `postgresql://proof:fixture@127.0.0.1:5432/${ADMIN_DATABASE}`;
    expect(fixtureUrl(local).hostname).toBe('127.0.0.1');
    expect(() => fixtureUrl('')).toThrow(
      'BFF_CEREMONY_TEST_DATABASE_URL is required',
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
        'A dedicated local ceremony PostgreSQL fixture is required',
      );
    }
  });
});

// Gate [17] owns the database and independently floors every real case.
const describePg = process.env.BFF_CEREMONY_TEST_DATABASE_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

const ORIGIN = 'https://portal.brightpath.example';
const OTHER_ORIGIN = 'https://other-portal.brightpath.example';
const PROVIDER = 'https://identity.brightpath.example';
const SECRET = 'isolated-pg-ceremony-jwt-test-key-not-production';
const OLD_PASSWORD = 'Old!Passw0rd#Before1';
const NEW_PASSWORD = 'Str0ng!Passphrase#2026';
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const effects: string[] = [];

interface Account {
  userId: string;
  tenantId: string;
  email: string;
}

/** Supabase /auth/v1/token + /logout double over the real account table. */
class ProviderDouble {
  readonly accounts = new Map<string, { userId: string; password: string }>();
  readonly grants: string[] = [];
  readonly logouts: string[] = [];
  readonly issued: string[] = [];
  /** Sessions the throwaway password grants created and nobody adopted. */
  readonly sessionIds: string[] = [];

  reset(): void {
    this.grants.length = 0;
    this.logouts.length = 0;
    this.sessionIds.length = 0;
  }

  private json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  readonly transport = (
    input: string | URL | globalThis.Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    if (url.origin !== PROVIDER) throw new Error('unexpected provider URL');
    if (url.pathname === '/auth/v1/logout') {
      this.logouts.push(
        String((init?.headers as Record<string, string>).Authorization),
      );
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (url.pathname !== '/auth/v1/token')
      throw new Error('unexpected provider path');
    const grant = url.searchParams.get('grant_type') ?? '';
    this.grants.push(grant);
    const body = JSON.parse(String(init?.body)) as Record<string, string>;
    if (grant !== 'password') throw new Error('unexpected grant');
    const account = this.accounts.get(String(body.email).toLowerCase());
    if (!account || account.password !== body.password)
      return Promise.resolve(
        this.json({ error: 'invalid_grant', error_description: 'bad' }, 400),
      );
    const now = Math.floor(Date.now() / 1000);
    const sessionId = randomUUID();
    this.sessionIds.push(sessionId);
    const accessToken = sign(
      {
        sub: account.userId,
        role: 'authenticated',
        session_id: sessionId,
        email: body.email,
        // Realistic: a provider stamps `iat` with the issue second. A cutoff that
        // compares whole seconds would reject a token minted right after it.
        iat: now,
        exp: now + 300,
        amr: [{ method: 'password', timestamp: now }],
      },
      SECRET,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${PROVIDER}/auth/v1`,
      },
    );
    const refreshToken = `provider-refresh-canary-${randomUUID()}`;
    this.issued.push(accessToken, refreshToken);
    return Promise.resolve(
      this.json({
        token_type: 'bearer',
        access_token: accessToken,
        refresh_token: refreshToken,
        user: { id: account.userId },
      }),
    );
  };
}

/** Admin port that mutates the real auth.users rows; outcomes are scriptable. */
class PgAdmin implements CeremonyIdentityAdmin {
  readonly setCalls: Array<{ userId: string; confirmEmail: boolean }> = [];
  passwordOutcomes: CeremonyPasswordOutcome[] = [];
  createOutcomes: CeremonyCreateOutcome[] = [];
  deleteOk = true;
  /** Runs after a successful create and before its response returns. */
  afterCreate: (() => Promise<void>) | null = null;
  /** Holds every setPassword until released (a lost-response model). */
  hold: Promise<void> | null = null;

  /** A pool, like the real provider: concurrent requests are concurrent statements. */
  constructor(
    private readonly db: () => Pool,
    private readonly provider: ProviderDouble,
  ) {}

  reset(): void {
    this.setCalls.length = 0;
    this.passwordOutcomes = [];
    this.createOutcomes = [];
    this.deleteOk = true;
    this.afterCreate = null;
    this.hold = null;
  }

  async createUser(input: CeremonyCreateInput): Promise<CeremonyCreateOutcome> {
    const scripted = this.createOutcomes.shift();
    if (scripted) return scripted;
    const userId = randomUUID();
    // The provider's unique email index decides a creation race atomically.
    const inserted = await this.db().query(
      `INSERT INTO auth.users(id,email,is_anonymous,is_sso_user,email_confirmed_at,
         raw_app_meta_data,raw_user_meta_data)
       VALUES($1,$2,false,false,$3,$4,$5)
       ON CONFLICT (lower(email)) WHERE is_sso_user = false DO NOTHING`,
      [
        userId,
        input.email,
        input.confirmEmail ? new Date() : null,
        JSON.stringify(input.appMetadata),
        JSON.stringify(input.userMetadata),
      ],
    );
    if (!inserted.rowCount) return { outcome: 'exists' };
    if (input.password)
      this.provider.accounts.set(input.email.toLowerCase(), {
        userId,
        password: input.password,
      });
    if (this.afterCreate) await this.afterCreate();
    return { outcome: 'created', userId };
  }

  async setPassword(
    userId: string,
    password: string,
    confirmEmail: boolean,
  ): Promise<CeremonyPasswordOutcome> {
    this.setCalls.push({ userId, confirmEmail });
    if (this.hold) await this.hold;
    const outcome = this.passwordOutcomes.shift() ?? 'ok';
    if (outcome !== 'ok') return outcome;
    const row = await this.db().query<{ email: string }>(
      'SELECT email FROM auth.users WHERE id=$1',
      [userId],
    );
    this.provider.accounts.set(row.rows[0].email.toLowerCase(), {
      userId,
      password,
    });
    if (confirmEmail)
      await this.db().query(
        'UPDATE auth.users SET email_confirmed_at=now() WHERE id=$1',
        [userId],
      );
    return 'ok';
  }

  async deleteUser(userId: string): Promise<boolean> {
    if (!this.deleteOk) return false;
    const row = await this.db().query<{ email: string }>(
      'DELETE FROM auth.users WHERE id=$1 RETURNING email',
      [userId],
    );
    if (row.rowCount)
      this.provider.accounts.delete(row.rows[0].email.toLowerCase());
    return true;
  }
}

@Controller('users/me')
@UseGuards(SupabaseGuard)
class RefusedFixtureController {
  @Post('password-changed')
  changed(@Req() req: Request) {
    effects.push(`password-changed:${(req.user as { sub: string }).sub}`);
    return { ok: true };
  }
}

@Controller('bff-ceremony-fixture')
@UseGuards(SupabaseGuard)
class GatedFixtureController {
  @Get('gated')
  @UseGuards(RecentReauthGuard)
  gated(@Req() req: Request) {
    return { userId: (req.user as { sub: string }).sub };
  }
}

interface Instance {
  name: string;
  pool: Pool;
  prisma: PrismaClient;
  app: INestApplication;
  web: BffWebSessionRuntime;
  ceremonies: BffCeremonyRuntime;
  url: string;
}

describePg(
  'INV-SEC-030 identity ceremonies over HTTP on real PostgreSQL',
  () => {
    const database = `brightpath_bff_ceremony_${randomUUID().replaceAll('-', '')}`;
    const provider = new ProviderDouble();
    const capture = new CaptureMailAdapter();
    const previous = {
      secret: process.env.SUPABASE_JWT_SECRET,
      url: process.env.SUPABASE_URL,
    };
    const sessionEnv = (origin: string) => ({
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_PORTAL_ORIGIN: origin,
      SUPABASE_URL: PROVIDER,
      BFF_PROVIDER_API_KEY: 'isolated-publishable-key',
      BFF_PROVIDER_TIMEOUT_MS: '5000',
      BFF_SESSION_ACTIVE_KEY_ID: 'pg1',
      BFF_SESSION_KEYS: keyring,
      BFF_SESSION_IDLE_SECONDS: '600',
      BFF_SESSION_ABSOLUTE_SECONDS: '3600',
      BFF_LOGIN_ATTEMPT_SECONDS: '30',
      BFF_REFRESH_ATTEMPT_SECONDS: '10',
    });
    const keyring = `pg1:${randomBytes(32).toString('base64url')}:${randomBytes(32).toString('base64url')}`;
    const ceremonyConfig = loadBffCeremonyConfig({
      BFF_CEREMONIES_ENABLED: 'true',
      BFF_RECOVERY_LINK_SECONDS: '1800',
      BFF_SETUP_LINK_SECONDS: '259200',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      BFF_CEREMONY_ISSUE_LIMIT: '3',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
      BFF_VERIFICATION_LIMIT: '3',
    })!;
    let admin: Client;
    let owner: Client;
    let monitor: Client;
    let providerPool: Pool;
    let pgAdmin: PgAdmin;
    let created = false;
    let dbUrl: URL;
    let a: Instance;
    let b: Instance;
    let other: Instance;

    let clientIp = '198.51.100.0';
    let ipSequence = 0;
    const browserHeaders = (origin = ORIGIN) => ({
      Origin: origin,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      'X-Forwarded-For': clientIp,
    });
    const withCookie = (handle: string) => ({
      ...browserHeaders(),
      Cookie: `${BFF_COOKIE}=${handle}`,
    });
    const withCsrf = (handle: string, instance: Instance = a) => ({
      ...withCookie(handle),
      'X-BP-CSRF': instance.web.components!.policy.csrfToken(handle),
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
    const login = (
      instance: Instance,
      account: Account,
      password = OLD_PASSWORD,
    ) =>
      http(instance)
        .post('/auth/web-session/login')
        .set(browserHeaders())
        .send({ email: account.email, password });
    const current = (instance: Instance, handle: string) =>
      http(instance).get('/auth/web-session/current').set(withCookie(handle));
    const requestRecovery = (
      instance: Instance,
      email: string,
      ip = clientIp,
    ) =>
      http(instance)
        .post('/auth/web-session/recovery/request')
        .set({ ...browserHeaders(), 'X-Forwarded-For': ip })
        .send({ email });
    const complete = (
      instance: Instance,
      route: 'recovery' | 'setup',
      token: string,
      password = NEW_PASSWORD,
      origin = ORIGIN,
    ) =>
      http(instance)
        .post(`/auth/web-session/${route}/complete`)
        .set(browserHeaders(origin))
        .send({ token, password });

    async function seedAccount(
      over: { mustChange?: boolean; confirmed?: boolean } = {},
    ): Promise<Account> {
      const account: Account = {
        userId: randomUUID(),
        tenantId: randomUUID(),
        email: `teacher-${randomUUID().slice(0, 8)}@school.example`,
      };
      await owner.query(
        `INSERT INTO auth.users(id,email,is_anonymous,is_sso_user,email_confirmed_at)
         VALUES($1,$2,false,false,$3)`,
        [
          account.userId,
          account.email,
          over.confirmed === false
            ? null
            : new Date('2026-09-01T08:00:00.000Z'),
        ],
      );
      await owner.query(
        `INSERT INTO public.tenants(id,name,type,slug,country_code,status,is_active)
         VALUES($1,'Ceremony Proof School','school',$2,'KE','active',true)`,
        [account.tenantId, `ceremony-proof-${account.tenantId}`],
      );
      await owner.query(
        `INSERT INTO public.profiles(id,tenant_id,email,status,must_change_password)
         VALUES($1,$2,$3,'active',$4)`,
        [
          account.userId,
          account.tenantId,
          account.email,
          over.mustChange ?? false,
        ],
      );
      await owner.query(
        `INSERT INTO public.tenant_subscription(tenant_id,status) VALUES($1,'active')`,
        [account.tenantId],
      );
      await owner.query(
        `INSERT INTO public.tenant_security_settings(tenant_id,require_mfa) VALUES($1,false)`,
        [account.tenantId],
      );
      provider.accounts.set(account.email, {
        userId: account.userId,
        password: OLD_PASSWORD,
      });
      return account;
    }

    const challenges = async (userId: string) =>
      (
        await owner.query<{
          id: string;
          purpose: string;
          state: string;
          attempts: number;
          token_hash: string;
          origin: string;
        }>(
          `SELECT id,purpose,state,attempts,token_hash,origin
           FROM public.web_ceremony_challenges WHERE user_id=$1 ORDER BY created_at`,
          [userId],
        )
      ).rows;
    const ceremonyEvents = async (userId: string) =>
      (
        await owner.query<{ kind: string }>(
          `SELECT kind FROM public.web_ceremony_events WHERE user_id=$1 ORDER BY created_at, id`,
          [userId],
        )
      ).rows.map((row) => row.kind);
    const sessionStates = async (userId: string) =>
      (
        await owner.query<{ state: string }>(
          'SELECT state FROM public.bff_sessions WHERE user_id=$1 ORDER BY created_at',
          [userId],
        )
      ).rows.map((row) => row.state);
    const lastToken = () => capturedToken(capture.messages.at(-1)!);
    const lastMessage = () => capture.messages.at(-1)!;

    async function instance(
      name: string,
      url: URL,
      origin = ORIGIN,
    ): Promise<Instance> {
      const pool = new Pool({
        connectionString: url.toString(),
        options: '-c role=service_role',
        application_name: `bff-ceremony-${name}`,
        max: 6,
      });
      // Same pin PrismaService applies: the proof must not depend on the
      // database's default session time zone (it failed 6 of 27 off UTC).
      pinSessionTimeZoneToUtc(pool);
      const prisma = new PrismaClient({
        adapter: new PrismaPg(pool, { schema: 'public' }),
      });
      const db = double<PrismaService>(prisma);
      const strategy = new SupabaseStrategy(db);
      const web = BffWebSessionRuntime.fromConfig(
        loadBffRuntimeConfig(sessionEnv(origin))!,
        db,
        strategy,
        double<typeof fetch>(provider.transport),
      );
      const ceremonies = BffCeremonyRuntime.fromConfig(
        ceremonyConfig,
        web.components!,
        {
          directory: new PrismaCeremonyIdentityDirectory(db),
          admin: pgAdmin,
          db,
          security: new SecuritySessionsService(db),
          strategy,
        },
      );
      const mail = new TransactionalMailService(capture, origin);
      const cache = {
        isAvailable: () => true,
        get: () => Promise.resolve(null),
        set: () => Promise.resolve(undefined),
      };
      // ReleaseAdmissionGuard delegates to the stage-one release envelope
      // (INV-AUTHZ-032); this unrestricted-runtime proof must never consult it.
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
            throttlers: [
              { name: 'short', ttl: 1000, limit: 1000 },
              { name: 'medium', ttl: 10000, limit: 1000 },
              { name: 'long', ttl: 60000, limit: 1000 },
            ],
            storage: new PostgresThrottlerStorage(db),
          }),
        ],
        controllers: [
          BffWebSessionController,
          BffCeremonyController,
          InvitationCeremonyController,
          RefusedFixtureController,
          GatedFixtureController,
        ],
        providers: [
          ...(APP_GUARDS as never[]),
          { provide: SupabaseStrategy, useValue: strategy },
          { provide: BffWebSessionRuntime, useValue: web },
          { provide: BffCeremonyRuntime, useValue: ceremonies },
          { provide: ReleaseEnvelopeService, useValue: releaseEnvelope },
          { provide: PrismaService, useValue: db },
          { provide: CacheService, useValue: cache },
          { provide: TransactionalMailService, useValue: mail },
          {
            provide: AccountSetupService,
            useValue: new AccountSetupService(ceremonies, mail),
          },
          {
            provide: OnboardingInvitationAcceptanceService,
            useValue: new OnboardingInvitationAcceptanceService(db),
          },
          BffWebSessionService,
          BffCeremonyService,
          InvitationCeremonyService,
          RecentReauthGuard,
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
        web,
        ceremonies,
        url: `http://127.0.0.1:${address.port}`,
      };
    }

    async function backendWait(applicationName: string): Promise<number> {
      for (let poll = 0; poll < 500; poll++) {
        const rows = await monitor.query<{ pid: number }>(
          `SELECT pid FROM pg_stat_activity
          WHERE datname=$1 AND application_name=$2 AND wait_event_type='Lock'`,
          [database, applicationName],
        );
        if (rows.rowCount && rows.rowCount >= 1) return rows.rows[0].pid;
        await pause(10);
      }
      throw new Error(`Expected ${applicationName} to wait on a row lock`);
    }

    beforeAll(async () => {
      process.env.SUPABASE_JWT_SECRET = SECRET;
      process.env.SUPABASE_URL = PROVIDER;
      const base = fixtureUrl();
      admin = new Client({ connectionString: base.toString() });
      await admin.connect();
      const template = await admin.query(
        'SELECT 1 FROM pg_database WHERE datname=$1',
        [TEMPLATE],
      );
      expect(template.rowCount).toBe(1);
      await admin.query(`CREATE DATABASE "${database}" TEMPLATE "${TEMPLATE}"`);
      created = true;
      const url = new URL(base.toString());
      url.pathname = `/${database}`;
      dbUrl = url;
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
            'public.web_ceremony_challenges',
            'public.web_ceremony_events',
            'public.web_ceremony_verification_budgets',
            'public.bff_sessions',
            'public.profiles',
            'public.user_sessions',
            'public.user_invitations_v2',
            'public.rate_limit',
            'auth.users',
          ],
        ],
      );
      expect(objects.rows.every((row) => row.name !== null)).toBe(true);
      expect(APP_GUARDS.map((guard) => guard.useClass)).toContain(
        BffGlobalIntakeGuard,
      );
      // The real provider's uniqueness rule (auth.users email, non-SSO), which
      // the baseline fixture does not carry: a creation race has one winner.
      await owner.query(
        `CREATE UNIQUE INDEX users_email_partial_key ON auth.users (lower(email))
         WHERE is_sso_user = false`,
      );
      providerPool = new Pool({
        connectionString: url.toString(),
        application_name: 'bff-ceremony-provider-double',
        max: 6,
      });
      pgAdmin = new PgAdmin(() => providerPool, provider);
      a = await instance('a', url);
      b = await instance('b', url);
      other = await instance('other', url, OTHER_ORIGIN);
    });

    afterAll(async () => {
      for (const item of [a, b, other].filter(Boolean)) {
        await item.app.close();
        await item.prisma.$disconnect();
        await item.pool.end();
      }
      if (providerPool) await providerPool.end();
      if (owner) await owner.end();
      if (monitor) await monitor.end();
      if (created)
        await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
      if (admin) await admin.end();
      if (previous.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = previous.secret;
      if (previous.url === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previous.url;
    });

    beforeEach(() => {
      provider.reset();
      pgAdmin.reset();
      capture.reset();
      effects.length = 0;
      clientIp = `198.51.100.${++ipSequence}`;
    });

    describe('password recovery', () => {
      it('issues one link on one instance, redeems it on the other, and ends every session', async () => {
        const account = await seedAccount({ mustChange: true });
        const signedIn = cookieOf(await login(a, account).expect(200));
        await current(b, signedIn).expect(200);

        const asked = await requestRecovery(
          a,
          account.email.toUpperCase(),
        ).expect(202);
        expect(asked.body).toEqual({ accepted: true });
        expect(capture.messages).toHaveLength(1);
        expect(lastMessage().text).toContain(`${ORIGIN}/reset-password#token=`);
        const token = lastToken();
        const [row] = await challenges(account.userId);
        // Only a keyed digest is stored: the token's secret half never appears.
        expect(row.token_hash).toMatch(/^pg1\.[0-9a-f]{64}$/);
        expect(JSON.stringify(row)).not.toContain(token.split('.')[1]);
        expect(row).toMatchObject({
          purpose: 'recovery',
          state: 'ISSUED',
          origin: ORIGIN,
        });

        const done = await complete(b, 'recovery', token).expect(204);
        expect(setCookies(done)).toEqual([]);
        expect(provider.accounts.get(account.email)!.password).toBe(
          NEW_PASSWORD,
        );
        expect((await challenges(account.userId))[0].state).toBe('CONSUMED');
        expect(await ceremonyEvents(account.userId)).toEqual([
          'ISSUED',
          'CLAIMED',
          'CONSUMED',
        ]);
        // The pre-existing session died on BOTH instances, and no new one exists.
        await current(a, signedIn).expect(401);
        await current(b, signedIn).expect(401);
        expect(await sessionStates(account.userId)).toEqual(['REVOKED']);
        expect(
          (
            await owner.query(
              'SELECT must_change_password FROM public.profiles WHERE id=$1',
              [account.userId],
            )
          ).rows[0].must_change_password,
        ).toBe(false);
        expect(capture.messages.map((m) => m.kind)).toEqual([
          'password_recovery',
          'password_changed',
        ]);
        // The new password works; the old one no longer does.
        await login(a, account, OLD_PASSWORD).expect(401);
        await login(b, account, NEW_PASSWORD).expect(200);
      });

      it('answers a known and an unknown mailbox identically and mints a link only for the known one', async () => {
        const account = await seedAccount();
        const known = await requestRecovery(a, account.email).expect(202);
        const unknown = await requestRecovery(
          b,
          'nobody@school.example',
        ).expect(202);
        expect(unknown.body).toEqual(known.body);
        expect(Object.keys(unknown.headers).sort()).toEqual(
          Object.keys(known.headers)
            .sort()
            .filter((h) => h !== 'etag')
            .concat(
              Object.keys(unknown.headers).includes('etag') ? ['etag'] : [],
            )
            .sort(),
        );
        expect(capture.messages).toHaveLength(1);
        expect(await challenges(account.userId)).toHaveLength(1);
      });

      it('is single-use under concurrent redemption across instances: exactly one winner, one provider write', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        pgAdmin.hold = pause(150); // keep the winner in flight while the others race
        const results = await Promise.all(
          [a, b, a, b, a, b, a, b].map((instance) =>
            complete(instance, 'recovery', token),
          ),
        );
        expect(results.map((res) => res.status).sort()).toEqual([
          204, 401, 401, 401, 401, 401, 401, 401,
        ]);
        expect(pgAdmin.setCalls).toHaveLength(1);
        const kinds = await ceremonyEvents(account.userId);
        expect(kinds.filter((kind) => kind === 'CLAIMED')).toHaveLength(1);
        expect(kinds.filter((kind) => kind === 'CONSUMED')).toHaveLength(1);
        expect(kinds.filter((kind) => kind === 'DENIED')).toHaveLength(7);
        expect((await challenges(account.userId))[0].state).toBe('CONSUMED');
      });

      it('refuses an expired link, and a link that expires while its claim waits on the row lock', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const expired = lastToken();
        await owner.query(
          `UPDATE public.web_ceremony_challenges
            SET expires_at = clock_timestamp() - interval '1 second', created_at = clock_timestamp() - interval '2 seconds'
          WHERE user_id=$1`,
          [account.userId],
        );
        await complete(a, 'recovery', expired).expect(401);
        expect((await challenges(account.userId))[0].state).toBe('ISSUED');
        expect(pgAdmin.setCalls).toHaveLength(0);

        // A valid link whose claim blocks on a held row lock and wakes up after expiry.
        const racer = await seedAccount();
        await requestRecovery(a, racer.email).expect(202);
        const token = lastToken();
        const hold = new Client({ connectionString: dbUrl.toString() });
        hold.on('error', () => undefined);
        await hold.connect();
        await hold.query('BEGIN');
        await hold.query(
          'SELECT 1 FROM public.web_ceremony_challenges WHERE user_id=$1 FOR UPDATE',
          [racer.userId],
        );
        const pending = complete(b, 'recovery', token).then((res) => res);
        await backendWait('bff-ceremony-b');
        await hold.query(
          `UPDATE public.web_ceremony_challenges
            SET expires_at = clock_timestamp(), created_at = clock_timestamp() - interval '1 second'
          WHERE user_id=$1`,
          [racer.userId],
        );
        await hold.query('COMMIT');
        await hold.end();
        expect((await pending).status).toBe(401);
        expect(pgAdmin.setCalls).toHaveLength(0);
        expect((await challenges(racer.userId))[0].state).toBe('ISSUED');
        // Control: the same wait WITHOUT expiry still claims successfully.
        const control = await seedAccount();
        await requestRecovery(a, control.email).expect(202);
        const controlToken = lastToken();
        const hold2 = new Client({ connectionString: dbUrl.toString() });
        hold2.on('error', () => undefined);
        await hold2.connect();
        await hold2.query('BEGIN');
        await hold2.query(
          'SELECT 1 FROM public.web_ceremony_challenges WHERE user_id=$1 FOR UPDATE',
          [control.userId],
        );
        const controlPending = complete(b, 'recovery', controlToken).then(
          (res) => res,
        );
        await backendWait('bff-ceremony-b');
        await hold2.query('COMMIT');
        await hold2.end();
        expect((await controlPending).status).toBe(204);
      });

      it('binds a link to its issuing origin: another origin and another purpose are refused', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        // Wrong Origin header: refused by the ceremony policy before storage.
        await http(a)
          .post('/auth/web-session/recovery/complete')
          .set(browserHeaders('https://evil.example'))
          .send({ token, password: NEW_PASSWORD })
          .expect(403);
        // An instance configured for ANOTHER portal origin sees it as unknown.
        await complete(
          other,
          'recovery',
          token,
          NEW_PASSWORD,
          OTHER_ORIGIN,
        ).expect(401);
        // A recovery token is not a setup token.
        await complete(a, 'setup', token).expect(401);
        expect((await challenges(account.userId))[0].state).toBe('ISSUED');
        expect(pgAdmin.setCalls).toHaveLength(0);
        // The token digest is purpose-bound, so a recovery token presented as a
        // setup token is simply unknown (no row, no event); the origin mismatch
        // finds the row and is recorded as DENIED.
        expect(await ceremonyEvents(account.userId)).toEqual([
          'ISSUED',
          'DENIED',
        ]);
        await complete(b, 'recovery', token).expect(204);
      });

      it('enforces purpose and origin inside the claim routine itself, even for a correct digest', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const digest = (await challenges(account.userId))[0].token_hash;
        const claim = (purpose: string, origin: string) =>
          owner.query(
            'SELECT id FROM public.web_ceremony_claim($1,$2,$3,$4,$5)',
            [
              digest,
              purpose,
              origin,
              randomUUID(),
              ceremonyConfig.claimAttempts,
            ],
          );
        expect((await claim('account_setup', ORIGIN)).rowCount).toBe(0);
        expect((await claim('recovery', OTHER_ORIGIN)).rowCount).toBe(0);
        expect((await claim('recovery', ORIGIN)).rowCount).toBe(1);
        expect((await claim('recovery', ORIGIN)).rowCount).toBe(0);
        expect(await ceremonyEvents(account.userId)).toEqual([
          'ISSUED',
          'DENIED',
          'DENIED',
          'CLAIMED',
          'DENIED',
        ]);
      });

      it('treats an exact replay of an issuance as a no-op and still refuses a conflicting id', async () => {
        const account = await seedAccount();
        const id = randomUUID();
        const hash = `k1.${'a'.repeat(64)}`;
        const issue = (digest: string) =>
          owner.query(
            'SELECT public.web_ceremony_issue($1,$2,$3,$4,$5,$6,$7,$8,$9) AS ok',
            [
              id,
              'recovery',
              account.userId,
              `k1.${'b'.repeat(64)}`,
              digest,
              ORIGIN,
              new Date(Date.now() + 600_000),
              3600,
              10,
            ],
          );
        expect((await issue(hash)).rows[0].ok).toBe(true);
        expect((await issue(hash)).rows[0].ok).toBe(true);
        expect(await ceremonyEvents(account.userId)).toEqual(['ISSUED']);
        expect(await challenges(account.userId)).toHaveLength(1);
        expect((await challenges(account.userId))[0].state).toBe('ISSUED');
        await expect(issue(`k1.${'c'.repeat(64)}`)).rejects.toThrow(
          /duplicate key|challenges_pkey/,
        );
      });

      it('lets an abandoned claim be reclaimed only after its lease, and the crashed claimant can no longer finish', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        const [issued] = await challenges(account.userId);
        const crashed = randomUUID();
        const claim = (id: string) =>
          owner.query(
            'SELECT id FROM public.web_ceremony_claim($1,$2,$3,$4,$5)',
            [
              issued.token_hash,
              'recovery',
              ORIGIN,
              id,
              ceremonyConfig.claimAttempts,
            ],
          );
        // A process claims the link and dies before finish/release/fail.
        expect((await claim(crashed)).rowCount).toBe(1);
        // A live claim is never taken over, over HTTP or in the routine.
        await complete(b, 'recovery', token).expect(401);
        expect((await claim(randomUUID())).rowCount).toBe(0);
        expect((await challenges(account.userId))[0]).toMatchObject({
          state: 'CLAIMED',
          attempts: 0,
        });
        // Past the lease the claim is abandoned and the link redeems once.
        await owner.query(
          `UPDATE public.web_ceremony_challenges
              SET claimed_at = clock_timestamp() - interval '361 seconds'
            WHERE id=$1`,
          [issued.id],
        );
        await complete(b, 'recovery', token).expect(204);
        expect((await challenges(account.userId))[0]).toMatchObject({
          state: 'CONSUMED',
          attempts: 1,
        });
        // The crashed claimant's late finish matches nothing.
        expect(
          (
            await owner.query(
              'SELECT public.web_ceremony_finish($1,$2) AS done',
              [issued.id, crashed],
            )
          ).rows[0].done,
        ).toBe(false);
        await complete(a, 'recovery', token).expect(401);
      });

      it('fails a challenge instead of reclaiming an abandoned claim once the attempt cap would be reached', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        const [issued] = await challenges(account.userId);
        const claim = (max: number) =>
          owner.query(
            'SELECT id FROM public.web_ceremony_claim($1,$2,$3,$4,$5)',
            [issued.token_hash, 'recovery', ORIGIN, randomUUID(), max],
          );
        expect((await claim(ceremonyConfig.claimAttempts)).rowCount).toBe(1);
        // The claimant crashed after the cap-1 earlier attempts: the lease is
        // over and the next reclaim would be attempt number `claimAttempts`.
        await owner.query(
          `UPDATE public.web_ceremony_challenges
              SET claimed_at = clock_timestamp() - interval '361 seconds',
                  attempts = $2
            WHERE id=$1`,
          [issued.id, ceremonyConfig.claimAttempts - 1],
        );
        expect((await claim(ceremonyConfig.claimAttempts)).rowCount).toBe(0);
        expect((await challenges(account.userId))[0]).toMatchObject({
          state: 'FAILED',
          attempts: ceremonyConfig.claimAttempts,
        });
        expect(await ceremonyEvents(account.userId)).toEqual([
          'ISSUED',
          'CLAIMED',
          'FAILED',
          'DENIED',
        ]);
        await complete(b, 'recovery', token).expect(401);
        await expect(claim(0)).rejects.toThrow(/Web ceremony claim refused/);
      });

      it('lets a newer link supersede the older one, and a completed change void every other link', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const first = lastToken();
        await requestRecovery(b, account.email).expect(202);
        const second = lastToken();
        expect((await challenges(account.userId)).map((c) => c.state)).toEqual([
          'SUPERSEDED',
          'ISSUED',
        ]);
        await complete(a, 'recovery', first).expect(401);
        // A setup link issued for the same user is voided by the recovery.
        await new AccountSetupService(
          a.ceremonies,
          new TransactionalMailService(capture, ORIGIN),
        ).issueAndSend({
          userId: account.userId,
          email: account.email,
        });
        const setup = lastToken();
        await complete(b, 'recovery', second).expect(204);
        await complete(a, 'setup', setup).expect(401);
        expect((await challenges(account.userId)).map((c) => c.state)).toEqual([
          'SUPERSEDED',
          'CONSUMED',
          'SUPERSEDED',
        ]);
      });

      it('voids a link when the mailbox it went to is no longer the account address', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        await owner.query('UPDATE auth.users SET email=$2 WHERE id=$1', [
          account.userId,
          `moved-${account.email}`,
        ]);
        await complete(b, 'recovery', token).expect(401);
        expect((await challenges(account.userId))[0].state).toBe('FAILED');
        expect(pgAdmin.setCalls).toHaveLength(0);
        await complete(a, 'recovery', token).expect(401);
      });

      it('gives a claim back only for a definitive password refusal, up to the cap, and never after an outage', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        pgAdmin.passwordOutcomes = ['rejected', 'rejected'];
        for (const attempts of [1, 2]) {
          const res = await complete(b, 'recovery', token).expect(400);
          expect(
            res.body.message ?? res.body.error?.message ?? '',
          ).toBeDefined();
          const [row] = await challenges(account.userId);
          expect(row).toMatchObject({ state: 'ISSUED', attempts });
        }
        pgAdmin.passwordOutcomes = ['unavailable'];
        await complete(a, 'recovery', token).expect(503);
        expect((await challenges(account.userId))[0].state).toBe('FAILED');
        const calls = pgAdmin.setCalls.length;
        await complete(b, 'recovery', token).expect(401);
        expect(pgAdmin.setCalls).toHaveLength(calls);
        // Sessions had already been ended before the ambiguous provider call.
        expect(await ceremonyEvents(account.userId)).toEqual([
          'ISSUED',
          'CLAIMED',
          'RELEASED',
          'CLAIMED',
          'RELEASED',
          'CLAIMED',
          'FAILED',
          'DENIED',
        ]);
      });

      it('fails the link when consecutive definitive refusals reach the attempt cap', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        pgAdmin.passwordOutcomes = ['rejected', 'rejected', 'rejected'];
        for (const attempts of [1, 2]) {
          await complete(a, 'recovery', token).expect(400);
          expect((await challenges(account.userId))[0]).toMatchObject({
            state: 'ISSUED',
            attempts,
          });
        }
        // The cap-th refusal is still answered as a refusal, but spends the link.
        await complete(b, 'recovery', token).expect(400);
        expect((await challenges(account.userId))[0]).toMatchObject({
          state: 'FAILED',
          attempts: 3,
        });
        const calls = pgAdmin.setCalls.length;
        await complete(a, 'recovery', token).expect(401);
        expect(pgAdmin.setCalls).toHaveLength(calls);
      });

      it('never gives an expired claim back: a refusal that arrives after expiry spends the link', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        let free!: () => void;
        pgAdmin.hold = new Promise<void>((resolve) => (free = resolve));
        pgAdmin.passwordOutcomes = ['rejected'];
        const pending = complete(a, 'recovery', token).then((res) => res);
        for (let poll = 0; poll < 500 && pgAdmin.setCalls.length === 0; poll++)
          await pause(10);
        expect(pgAdmin.setCalls).toHaveLength(1);
        await owner.query(
          `UPDATE public.web_ceremony_challenges
            SET expires_at = clock_timestamp() - interval '1 second', created_at = clock_timestamp() - interval '2 seconds'
          WHERE user_id=$1`,
          [account.userId],
        );
        free();
        expect((await pending).status).toBe(400);
        expect((await challenges(account.userId))[0].state).toBe('FAILED');
        await complete(b, 'recovery', token).expect(401);
        expect(pgAdmin.setCalls).toHaveLength(1);
      });

      it('checks the password policy before the claim over HTTP, so a weak password burns nothing', async () => {
        const account = await seedAccount();
        await requestRecovery(a, account.email).expect(202);
        const token = lastToken();
        await complete(a, 'recovery', token, 'short').expect(400);
        expect((await challenges(account.userId))[0].state).toBe('ISSUED');
        expect(await ceremonyEvents(account.userId)).toEqual(['ISSUED']);
        await complete(b, 'recovery', token).expect(204);
      });

      it('budgets issuance per account and window across instances without changing the answer', async () => {
        const account = await seedAccount();
        for (const instance of [a, b, a])
          await requestRecovery(instance, account.email).expect(202);
        expect(capture.messages).toHaveLength(3);
        const refused = await requestRecovery(b, account.email).expect(202);
        expect(refused.body).toEqual({ accepted: true });
        expect(capture.messages).toHaveLength(3);
        expect(await challenges(account.userId)).toHaveLength(3);
        expect(
          (await ceremonyEvents(account.userId)).filter(
            (k) => k === 'BUDGET_REFUSED',
          ),
        ).toHaveLength(1);
      });

      it('meters recovery requests per client address on the shared table across instances', async () => {
        const ip = `203.0.113.${ipSequence + 50}`;
        const statuses: number[] = [];
        for (let i = 0; i < 7; i++)
          statuses.push(
            (await requestRecovery(i % 2 ? a : b, 'nobody@school.example', ip))
              .status,
          );
        expect(statuses).toEqual([202, 202, 202, 202, 202, 429, 429]);
        await requestRecovery(
          a,
          'nobody@school.example',
          `203.0.113.${ipSequence + 99}`,
        ).expect(202);
      });
    });

    describe('account setup', () => {
      it('confirms the mailbox and sets the first password from a provisioning-issued link', async () => {
        const account = await seedAccount({ confirmed: false });
        const setup = new AccountSetupService(
          a.ceremonies,
          new TransactionalMailService(capture, ORIGIN),
        );
        await expect(
          setup.issueAndSend({
            userId: account.userId,
            email: account.email,
            role: 'teacher',
          }),
        ).resolves.toBe('SENT');
        expect(lastMessage().kind).toBe('account_setup');
        expect(lastMessage().text).toContain(`${ORIGIN}/set-password#token=`);
        await complete(b, 'setup', lastToken()).expect(204);
        expect(pgAdmin.setCalls).toEqual([
          { userId: account.userId, confirmEmail: true },
        ]);
        expect(
          (
            await owner.query(
              'SELECT email_confirmed_at FROM auth.users WHERE id=$1',
              [account.userId],
            )
          ).rows[0].email_confirmed_at,
        ).not.toBeNull();
        await login(a, account, NEW_PASSWORD).expect(200);
      });
    });

    describe('step-up and password change', () => {
      it('proves the password for THIS session only and never adopts the throwaway provider session', async () => {
        const account = await seedAccount();
        const first = cookieOf(await login(a, account).expect(200));
        const second = cookieOf(await login(b, account).expect(200));
        await http(a)
          .get('/bff-ceremony-fixture/gated')
          .set(withCookie(first))
          .expect(401);
        provider.reset();
        const res = await http(b)
          .post('/auth/web-session/reauth')
          .set(withCsrf(first, b))
          .send({ password: OLD_PASSWORD })
          .expect(200);
        expect(res.body).toEqual({
          reauthenticatedAt: expect.any(String),
          validForSeconds: 900,
        });
        // One password grant, whose session was ended and never stored anywhere.
        expect(provider.grants).toEqual(['password']);
        expect(provider.logouts).toHaveLength(1);
        expect(
          (
            await owner.query(
              'SELECT 1 FROM public.user_sessions WHERE session_token=$1',
              [provider.sessionIds[0]],
            )
          ).rowCount,
        ).toBe(0);
        await http(a)
          .get('/bff-ceremony-fixture/gated')
          .set(withCookie(first))
          .expect(200);
        // The sibling session of the same user did not become fresh.
        await http(b)
          .get('/bff-ceremony-fixture/gated')
          .set(withCookie(second))
          .expect(401);
      });

      it('counts wrong passwords in a durable per-account budget and stops asking the provider when spent', async () => {
        const account = await seedAccount();
        const handle = cookieOf(await login(a, account).expect(200));
        provider.reset();
        for (const instance of [a, b, a]) {
          const wrong = await http(instance)
            .post('/auth/web-session/reauth')
            .set(withCsrf(handle, instance))
            .send({ password: 'not the password' });
          expect(wrong.status).toBe(401);
        }
        expect(provider.grants).toHaveLength(3);
        const locked = await http(b)
          .post('/auth/web-session/reauth')
          .set(withCsrf(handle, b))
          .send({ password: OLD_PASSWORD });
        expect(locked.status).toBe(429);
        expect(provider.grants).toHaveLength(3);
        // Elapse the window: the budget resets and the right password works.
        await owner.query(
          `UPDATE public.web_ceremony_verification_budgets
            SET window_started_at = clock_timestamp() - interval '16 minutes' WHERE user_id=$1`,
          [account.userId],
        );
        await http(a)
          .post('/auth/web-session/reauth')
          .set(withCsrf(handle, a))
          .send({ password: OLD_PASSWORD })
          .expect(200);
      });

      it('changes the password, ends every other session, clears the flag and replaces the cookie', async () => {
        const account = await seedAccount({ mustChange: true });
        const keep = cookieOf(await login(a, account).expect(200));
        const other1 = cookieOf(await login(b, account).expect(200));
        const res = await http(b)
          .post('/auth/web-session/password/change')
          .set(withCsrf(keep, b))
          .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
          .expect(200);
        expect(res.body.passwordChanged).toBe(true);
        const replacement = cookieOf(res);
        expect(res.body.session.principal.mustChangePassword).toBe(false);
        expect(res.body.session.csrfToken).toBe(
          b.web.components!.policy.csrfToken(replacement),
        );
        // Old session and the sibling are dead on both instances; the new one lives.
        for (const dead of [keep, other1])
          for (const instance of [a, b])
            await current(instance, dead).expect(401);
        await current(a, replacement).expect(200);
        await current(b, replacement).expect(200);
        expect((await sessionStates(account.userId)).sort()).toEqual([
          'ACTIVE',
          'REVOKED',
          'REVOKED',
        ]);
        expect(provider.accounts.get(account.email)!.password).toBe(
          NEW_PASSWORD,
        );
        expect(
          (
            await owner.query(
              'SELECT must_change_password FROM public.profiles WHERE id=$1',
              [account.userId],
            )
          ).rows[0].must_change_password,
        ).toBe(false);
        expect(
          (
            await owner.query(
              'SELECT count(*)::int AS n FROM public.user_sessions WHERE user_id=$1 AND is_active=true',
              [account.userId],
            )
          ).rows[0].n,
        ).toBeLessThanOrEqual(1);
        expect(capture.messages.map((m) => m.kind)).toEqual([
          'password_changed',
        ]);
      });

      it('changes nothing for a wrong current password and needs the CSRF value and a cookie', async () => {
        const account = await seedAccount();
        const handle = cookieOf(await login(a, account).expect(200));
        await http(a)
          .post('/auth/web-session/password/change')
          .set(withCsrf(handle))
          .send({ currentPassword: 'wrong', newPassword: NEW_PASSWORD })
          .expect(401);
        await http(a)
          .post('/auth/web-session/password/change')
          .set(withCookie(handle))
          .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
          .expect(403);
        await http(a)
          .post('/auth/web-session/password/change')
          .set(browserHeaders())
          .send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD })
          .expect(401);
        expect(pgAdmin.setCalls).toHaveLength(0);
        expect(provider.accounts.get(account.email)!.password).toBe(
          OLD_PASSWORD,
        );
        await current(a, handle).expect(200);
      });
    });

    describe('invitation acceptance', () => {
      async function seedInvitation(over: { role?: string } = {}) {
        const inviter = await seedAccount();
        await owner.query(
          `INSERT INTO public.users(id,tenant_id,email,first_name,last_name,status,two_factor_enabled,preferred_language,created_at,updated_at)
           VALUES($1,$2,$3,'In','Viter','active',false,'en',now(),now()) ON CONFLICT (id) DO NOTHING`,
          [inviter.userId, inviter.tenantId, inviter.email],
        );
        const token = randomBytes(32).toString('hex');
        const email = `invitee-${randomUUID().slice(0, 8)}@school.example`;
        const id = randomUUID();
        await owner.query(
          `INSERT INTO public.user_invitations_v2(id,tenant_id,invited_by,username,display_name,email,role,status,invitation_token,expires_at)
           VALUES($1,$2,$3,$4,'Invitee Admin',$5,$6,'pending',$7, now() + interval '1 hour')`,
          [
            id,
            inviter.tenantId,
            inviter.userId,
            `invitee${id.slice(0, 6)}`,
            email,
            over.role ?? 'owner',
            token,
          ],
        );
        return { id, token, email, tenantId: inviter.tenantId };
      }
      const accept = (
        instance: Instance,
        token: string,
        password = NEW_PASSWORD,
      ) =>
        http(instance)
          .post('/auth/web-session/invitation/accept')
          .set(browserHeaders())
          .send({ token, password });
      const accountFor = async (email: string) =>
        (
          await owner.query(
            'SELECT id, email_confirmed_at FROM auth.users WHERE lower(email)=lower($1)',
            [email],
          )
        ).rows;

      it('creates the confirmed account for the invited mailbox, accepts once, and refuses the second use', async () => {
        const invitation = await seedInvitation();
        const preview = await http(a)
          .post('/auth/web-session/invitation/preview')
          .set(browserHeaders())
          .send({ token: invitation.token })
          .expect(200);
        expect(JSON.stringify(preview.body)).not.toContain(invitation.token);
        await accept(b, invitation.token).expect(204);
        const [user] = await accountFor(invitation.email);
        expect(user.email_confirmed_at).not.toBeNull();
        expect(
          (
            await owner.query(
              'SELECT status FROM public.user_invitations_v2 WHERE id=$1',
              [invitation.id],
            )
          ).rows[0].status,
        ).toBe('accepted');
        expect(
          (
            await owner.query(
              'SELECT role, tenant_id FROM public.user_roles WHERE user_id=$1',
              [user.id],
            )
          ).rows,
        ).toEqual([{ role: 'owner', tenant_id: invitation.tenantId }]);
        expect(
          (
            await owner.query('SELECT 1 FROM public.profiles WHERE id=$1', [
              user.id,
            ])
          ).rowCount,
        ).toBe(1);
        await accept(a, invitation.token, 'An0ther!Passphrase#2').expect(401);
        await http(a)
          .post('/auth/web-session/invitation/preview')
          .set(browserHeaders())
          .send({ token: invitation.token })
          .expect(401);
        await login(
          a,
          {
            userId: user.id,
            tenantId: invitation.tenantId,
            email: invitation.email,
          },
          NEW_PASSWORD,
        ).expect(200);
      });

      it('lets exactly one of many concurrent acceptances win and leaves one account and one grant', async () => {
        const invitation = await seedInvitation();
        const results = await Promise.all(
          [a, b, a, b, a, b].map((instance) =>
            accept(instance, invitation.token),
          ),
        );
        const wins = results.filter((res) => res.status === 204);
        expect(wins).toHaveLength(1);
        expect(
          results
            .filter((res) => res.status !== 204)
            .every((res) => [401, 403, 409].includes(res.status)),
        ).toBe(true);
        const users = await accountFor(invitation.email);
        expect(users).toHaveLength(1);
        expect(
          (
            await owner.query(
              'SELECT count(*)::int AS n FROM public.user_roles WHERE user_id=$1',
              [users[0].id],
            )
          ).rows[0].n,
        ).toBe(1);
      });

      it('resumes only its own half-created account, for the password that account holds', async () => {
        const invitation = await seedInvitation();
        // The first attempt creates the account, then loses the invitation to a
        // cancellation before the acceptance runs, and the rollback is unconfirmed.
        pgAdmin.deleteOk = false;
        pgAdmin.afterCreate = async () => {
          await owner.query(
            `UPDATE public.user_invitations_v2 SET status='cancelled' WHERE id=$1`,
            [invitation.id],
          );
        };
        await accept(a, invitation.token).expect(401);
        pgAdmin.afterCreate = null;
        expect(await accountFor(invitation.email)).toHaveLength(1);
        // The invitation is revived (re-issue); a DIFFERENT password cannot take the account over.
        await owner.query(
          `UPDATE public.user_invitations_v2 SET status='pending' WHERE id=$1`,
          [invitation.id],
        );
        pgAdmin.deleteOk = true;
        await accept(b, invitation.token, 'Different!Passw0rd#9').expect(401);
        expect(
          (
            await owner.query(
              'SELECT status FROM public.user_invitations_v2 WHERE id=$1',
              [invitation.id],
            )
          ).rows[0].status,
        ).toBe('pending');
        // The password the account already holds resumes it.
        await accept(b, invitation.token, NEW_PASSWORD).expect(204);
        expect(await accountFor(invitation.email)).toHaveLength(1);
      });

      it('removes an account it created when the acceptance then fails, so a retry starts clean', async () => {
        const invitation = await seedInvitation();
        pgAdmin.afterCreate = async () => {
          await owner.query(
            `UPDATE public.user_invitations_v2 SET status='cancelled' WHERE id=$1`,
            [invitation.id],
          );
        };
        await accept(a, invitation.token).expect(401);
        pgAdmin.afterCreate = null;
        expect(await accountFor(invitation.email)).toHaveLength(0);
        expect(provider.accounts.has(invitation.email)).toBe(false);
      });

      it('never takes over an account that already existed', async () => {
        const invitation = await seedInvitation();
        const existing = await seedAccount();
        await owner.query('UPDATE auth.users SET email=$2 WHERE id=$1', [
          existing.userId,
          invitation.email,
        ]);
        provider.accounts.set(invitation.email, {
          userId: existing.userId,
          password: OLD_PASSWORD,
        });
        const res = await accept(a, invitation.token, OLD_PASSWORD);
        expect(res.status).toBe(409);
        expect(
          (
            await owner.query(
              'SELECT status FROM public.user_invitations_v2 WHERE id=$1',
              [invitation.id],
            )
          ).rows[0].status,
        ).toBe('pending');
        expect(provider.accounts.get(invitation.email)!.password).toBe(
          OLD_PASSWORD,
        );
      });
    });

    describe('routes a cookie principal must not reach', () => {
      it('refuses the superseded password acknowledgement for a cookie before any effect, never for Bearer', async () => {
        const account = await seedAccount();
        const handle = cookieOf(await login(a, account).expect(200));
        const refused = await http(a)
          .post('/users/me/password-changed')
          .set(withCsrf(handle))
          .send({})
          .expect(403);
        expect(refused.body.code).toBe('WEB_SESSION_CEREMONY_UNAVAILABLE');
        expect(effects).toEqual([]);
        // A native Bearer client (the provider's own JWT) is not a cookie principal.
        const token = provider.issued.at(-2)!;
        await http(a)
          .post('/users/me/password-changed')
          .set({ ...browserHeaders(), Authorization: `Bearer ${token}` })
          .send({})
          .expect(201);
        expect(effects).toEqual([`password-changed:${account.userId}`]);
      });
    });
  },
);
