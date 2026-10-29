import {
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import type { AddressInfo } from 'node:net';
import type { CacheService } from '../cache/cache.service';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import type { BffRefreshClaim, BffSessionStore } from './bff-session.store';
import { BffWebSessionController } from './bff-web-session.controller';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffWebSessionService } from './bff-web-session.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { double } from '../../test/support/test-double';

const origin = 'https://portal.brightpath.example';
const provider = 'https://identity.brightpath.example';
const secret = 'isolated-http-jwt-test-key-not-production';
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const email = 'teacher@school.example';
const confirmedAt = new Date('2026-09-01T08:00:00.000Z');
const effect = jest.fn();
type Row = {
  id: string;
  binding: BffCredentialBinding;
  credentials: BffProviderCredentials | null;
  state: 'ACTIVE' | 'REFRESHING' | 'REAUTH_REQUIRED' | 'REVOKED';
  attempt: string | null;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  digest: string;
};
const denied = () => new UnauthorizedException('BFF session is unavailable');

/** Stateful in-memory double of the private SQL routines; not PostgreSQL evidence. */
class MemoryStore implements Pick<
  BffSessionStore,
  | 'beginLogin'
  | 'create'
  | 'load'
  | 'claimRefresh'
  | 'finishRefresh'
  | 'failRefresh'
  | 'revoke'
> {
  readonly rows = new Map<string, Row>();
  readonly history = new Map<string, string>();
  readonly sessions = new Map<string, Row>();
  constructor(private readonly crypto: BffSessionCrypto) {}
  beginLogin(): Promise<string> {
    return Promise.resolve(randomUUID());
  }
  create(
    _attempt: string,
    scope: Pick<BffCredentialBinding, 'userId' | 'scope' | 'tenantId'>,
    credentials: BffProviderCredentials,
    idleExpiresAt: Date,
    absoluteExpiresAt: Date,
  ) {
    const { handle, digest } = this.crypto.createHandle();
    const binding = { ...scope, sessionId: randomUUID(), generation: 0 };
    const row: Row = {
      id: binding.sessionId,
      binding,
      credentials,
      state: 'ACTIVE',
      attempt: null,
      idleExpiresAt,
      absoluteExpiresAt,
      digest,
    };
    this.rows.set(digest, row);
    this.history.set(digest, row.id);
    this.sessions.set(row.id, row);
    return Promise.resolve({ handle, binding });
  }
  private active(handle: string): Row {
    const row = this.rows.get(this.crypto.digestHandle(handle));
    if (!row || row.state !== 'ACTIVE' || !row.credentials) throw denied();
    return row;
  }
  private material(row: Row) {
    return {
      binding: { ...row.binding },
      credentials: { ...row.credentials! },
      idleExpiresAt: row.idleExpiresAt,
      absoluteExpiresAt: row.absoluteExpiresAt,
    };
  }
  load(handle: string) {
    return Promise.resolve(this.material(this.active(handle)));
  }
  claimRefresh(handle: string): Promise<BffRefreshClaim> {
    const row = this.active(handle);
    row.state = 'REFRESHING';
    row.attempt = randomUUID();
    return Promise.resolve({ ...this.material(row), attemptId: row.attempt });
  }
  finishRefresh(
    claim: BffRefreshClaim,
    credentials: BffProviderCredentials,
    idleExpiresAt: Date,
  ) {
    const row = this.sessions.get(claim.binding.sessionId);
    if (
      !row ||
      row.state !== 'REFRESHING' ||
      row.attempt !== claim.attemptId ||
      row.binding.generation !== claim.binding.generation
    )
      throw denied();
    const { handle, digest } = this.crypto.createHandle();
    this.rows.delete(row.digest);
    row.digest = digest;
    row.binding = { ...row.binding, generation: row.binding.generation + 1 };
    row.state = 'ACTIVE';
    row.attempt = null;
    row.credentials = credentials;
    row.idleExpiresAt = idleExpiresAt;
    this.rows.set(digest, row);
    this.history.set(digest, row.id);
    return Promise.resolve({ handle, binding: row.binding });
  }
  failRefresh(claim: BffRefreshClaim): Promise<boolean> {
    const row = this.sessions.get(claim.binding.sessionId);
    if (!row || row.state !== 'REFRESHING' || row.attempt !== claim.attemptId)
      return Promise.resolve(false);
    row.state = 'REAUTH_REQUIRED';
    row.credentials = null;
    row.attempt = null;
    return Promise.resolve(true);
  }
  revoke(handle: string): Promise<boolean> {
    const id = this.history.get(this.crypto.digestHandle(handle));
    const row = id ? this.sessions.get(id) : undefined;
    if (!row || (row.state !== 'ACTIVE' && row.state !== 'REFRESHING'))
      return Promise.resolve(false);
    row.state = 'REVOKED';
    row.credentials = null;
    row.attempt = null;
    return Promise.resolve(true);
  }
}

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

/** Real Nest/Express/guards/JWT/crypto/provider-exchange over HTTP; account and
 * session storage are doubles. This proves the endpoint contract and guard
 * composition, not AppModule activation, PostgreSQL or a browser. */
describe('BFF web session endpoints over HTTP', () => {
  let app: INestApplication;
  // Listen on loopback explicitly: an ephemeral listen on `::` lets another
  // worker bind 127.0.0.1 on the same port on macOS, misrouting requests.
  let baseUrl = '';
  let store: MemoryStore;
  let seq = 0;
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 19),
      encryptionKey: Buffer.alloc(32, 27),
    },
  ]);
  const policy = new BffHttpPolicy(origin, 86400, crypto);
  const transport = jest.fn<
    Promise<Response>,
    [string | URL | Request, RequestInit?]
  >();
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    user_sessions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    tenant_subscription: { findUnique: jest.fn() },
    tenant_security_settings: { findUnique: jest.fn() },
    user_mfa: { findFirst: jest.fn() },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const profile = {
    tenant_id: tenantId,
    status: 'active',
    must_change_password: false,
  };
  const jwt = (expSeconds: number) => {
    const now = Math.floor(Date.now() / 1000);
    return sign(
      {
        sub: userId,
        role: 'authenticated',
        session_id: randomUUID(),
        email,
        iat: now - 5,
        exp: now + expSeconds,
      },
      secret,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${provider}/auth/v1`,
      },
    );
  };
  const providerJson = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  const browser = {
    Origin: origin,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
  };
  const cookieOf = (res: request.Response): string => {
    const header = res.headers['set-cookie'];
    const list = Array.isArray(header) ? header : [header];
    const line = list.find((c) => c?.startsWith(`${BFF_COOKIE}=`));
    expect(line).toBeDefined();
    return (line as string).split(';')[0].slice(BFF_COOKIE.length + 1);
  };
  const login = () =>
    request(baseUrl)
      .post('/auth/web-session/login')
      .set(browser)
      .send({ email, password: 'correct horse battery' });
  const withSession = (handle: string, csrf = policy.csrfToken(handle)) => ({
    ...browser,
    Cookie: `${BFF_COOKIE}=${handle}`,
    'X-BP-CSRF': csrf,
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    effect.mockReset();
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.SUPABASE_URL = provider;
    prisma.profiles.findUnique.mockResolvedValue(profile);
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.user_sessions.findMany.mockResolvedValue([]);
    prisma.user_sessions.updateMany.mockResolvedValue({ count: 1 });
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      status: 'active',
      current_period_end: null,
    });
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    prisma.user_mfa.findFirst.mockResolvedValue(null);
    // auth.users serves the private login lookup and the provider-authoritative
    // email confirmation read; each answers only its own statement.
    prisma.$queryRaw.mockImplementation(
      (query: { text?: string; values?: unknown[] }) =>
        Promise.resolve(
          query.text?.includes('email_confirmed_at')
            ? query.values?.[0] === userId
              ? [{ email_confirmed_at: confirmedAt }]
              : []
            : query.values?.[0] === email
              ? [{ id: userId }]
              : [],
        ),
    );
    transport.mockImplementation((url) => {
      seq += 1;
      const grant = String(url).split('grant_type=')[1];
      return Promise.resolve(
        providerJson({
          token_type: 'bearer',
          access_token: jwt(300),
          refresh_token: `refresh-canary-${grant}-${seq}`,
          user: { id: 'untrusted-provider-user' },
        }),
      );
    });
    store = new MemoryStore(crypto);
    const db = double<PrismaService>(prisma);
    const strategy = new SupabaseStrategy(db);
    const authenticator = new BffSessionAuthenticator(store, strategy);
    const lifecycle = new BffSessionLifecycle(
      db,
      store,
      new BffProviderExchange(
        provider,
        'isolated-publishable-key',
        5000,
        double<typeof fetch>(transport),
      ),
      strategy,
      authenticator,
      {
        idleMs: 600000,
        absoluteMs: 3600000,
        loginAttemptMs: 30000,
        refreshAttemptMs: 10000,
      },
    );
    const runtime = { components: { policy, store, lifecycle, authenticator } };
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BffWebSessionController, BoundaryController],
      providers: [
        { provide: SupabaseStrategy, useValue: strategy },
        { provide: BffWebSessionRuntime, useValue: runtime },
        BffWebSessionService,
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    const reflector = app.get(Reflector);
    app.useGlobalGuards(
      new BffRequestIntakeGuard(policy, authenticator, reflector),
      new SubscriptionGuard(
        reflector,
        db,
        double<CacheService>({
          isAvailable: () => true,
          get: async () => null,
          set: async () => undefined,
        }),
      ),
      new MustChangePasswordGuard(reflector, db),
      new MfaPolicyGuard(reflector, db),
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer() as { address: () => AddressInfo }).address().port}`;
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

  it('logs in with password, sets only the opaque host cookie and returns the safe projection', async () => {
    const res = await login().expect(200);
    const handle = cookieOf(res);
    const line = double<string[]>(res.headers['set-cookie'])[0];
    expect(line).toMatch(
      new RegExp(
        `^${BFF_COOKIE}=v1\\.[A-Za-z0-9_-]{43}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=(3600|3599); Expires=`,
      ),
    );
    expect(line).not.toMatch(/Domain=/);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['vercel-cdn-cache-control']).toBe('no-store');
    expect(res.body.principal).toEqual({
      userId,
      email,
      tenantId,
      scope: 'tenant',
      mustChangePassword: false,
      emailConfirmedAt: confirmedAt.toISOString(),
    });
    expect(res.body.csrfToken).toBe(policy.csrfToken(handle));
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'accessExpiresAt',
        'csrfToken',
        'expiresAt',
        'idleExpiresAt',
        'principal',
      ].sort(),
    );
    const stored = store.sessions.values().next().value as Row;
    const serialized = JSON.stringify({ body: res.body, headers: res.headers });
    expect(serialized).not.toContain(stored.credentials!.accessToken);
    expect(serialized).not.toContain(stored.credentials!.refreshToken);
    expect(serialized).not.toContain('canary');
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0];
    expect(String(url)).toBe(`${provider}/auth/v1/token?grant_type=password`);
    expect(JSON.stringify(init?.headers)).not.toMatch(
      /cookie|origin|sec-fetch/i,
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      email,
      password: 'correct horse battery',
    });
  });

  it('keeps unknown-identity and wrong-password failures identical and cookie-free', async () => {
    const unknown = await request(baseUrl)
      .post('/auth/web-session/login')
      .set(browser)
      .send({ email: 'nobody@school.example', password: 'whatever' })
      .expect(401);
    expect(transport).not.toHaveBeenCalled();
    transport.mockResolvedValue(
      providerJson(
        {
          error: 'invalid_grant',
          error_description: 'Invalid login credentials',
        },
        400,
      ),
    );
    const wrong = await login().expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(unknown.headers['set-cookie']).toBeUndefined();
    expect(wrong.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(wrong.body)).not.toMatch(
      /invalid_grant|Invalid login/,
    );
  });

  it('validates the login body before any identity or provider work', async () => {
    for (const body of [
      { email: 'not-an-email', password: 'x' },
      { email },
      { email, password: 'x', extra: 1 },
    ]) {
      await request(baseUrl)
        .post('/auth/web-session/login')
        .set(browser)
        .send(body)
        .expect(400);
    }
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([
    ['wrong origin', { Origin: 'https://evil.example' }],
    ['cross-site metadata', { 'Sec-Fetch-Site': 'cross-site' }],
    ['navigation destination', { 'Sec-Fetch-Dest': 'document' }],
    ['a Bearer credential', { Authorization: `Bearer ${jwt(300)}` }],
  ] as Array<[string, Record<string, string>]>)(
    'refuses login with %s before identity lookup or provider exchange',
    async (_name, override) => {
      await request(baseUrl)
        .post('/auth/web-session/login')
        .set({ ...browser, ...override })
        .send({ email, password: 'pw' })
        .expect(403);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(transport).not.toHaveBeenCalled();
    },
  );

  it('reads the live principal with the cookie and admits the same cookie on ordinary routes', async () => {
    const handle = cookieOf(await login().expect(200));
    const current = await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(200);
    expect(current.body.principal.userId).toBe(userId);
    expect(current.body.principal.emailConfirmedAt).toBe(
      confirmedAt.toISOString(),
    );
    expect(current.body.csrfToken).toBe(policy.csrfToken(handle));
    expect(current.headers['set-cookie']).toBeUndefined();
    const ordinary = await request(baseUrl)
      .get('/bff-fixture/principal')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(200);
    expect(ordinary.body).toEqual({ userId, tenantId });
    await request(baseUrl)
      .post('/bff-fixture/effect')
      .set(withSession(handle))
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('serves the CSRF probe from the cookie alone and refuses it without one', async () => {
    const handle = cookieOf(await login().expect(200));
    const probe = await request(baseUrl)
      .get('/auth/web-session/csrf')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(200);
    expect(probe.body).toEqual({ csrfToken: policy.csrfToken(handle) });
    await request(baseUrl)
      .get('/auth/web-session/csrf')
      .set(browser)
      .expect(401);
    await request(baseUrl)
      .get('/auth/web-session/csrf')
      .set({
        ...browser,
        Cookie: `${BFF_COOKIE}=${handle}`,
        'Sec-Fetch-Site': 'cross-site',
      })
      .expect(403);
  });

  it('refreshes after the stored access token expired, rotates the cookie and retires the old handle', async () => {
    const handle = cookieOf(await login().expect(200));
    const row = store.sessions.values().next().value as Row;
    row.credentials = { ...row.credentials!, accessToken: jwt(-60) };
    const storedRefreshToken = row.credentials.refreshToken;
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(401);
    const refreshed = await request(baseUrl)
      .post('/auth/web-session/refresh')
      .set(withSession(handle))
      .expect(200);
    const rotated = cookieOf(refreshed);
    expect(rotated).not.toBe(handle);
    expect(refreshed.body.csrfToken).toBe(policy.csrfToken(rotated));
    expect(transport).toHaveBeenCalledTimes(2);
    expect(String(transport.mock.calls[1][0])).toContain(
      'grant_type=refresh_token',
    );
    expect(JSON.parse(String(transport.mock.calls[1][1]?.body))).toEqual({
      refresh_token: storedRefreshToken,
    });
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${rotated}` })
      .expect(200);
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(401);
    await request(baseUrl)
      .post('/auth/web-session/refresh')
      .set(withSession(handle))
      .expect(401);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a stale CSRF value', (h: string) => withSession(h, 'A'.repeat(43))],
    [
      'no CSRF header',
      (h: string) => ({ ...browser, Cookie: `${BFF_COOKIE}=${h}` }),
    ],
    [
      'a foreign origin',
      (h: string) => ({ ...withSession(h), Origin: 'https://evil.example' }),
    ],
    [
      'cookie plus Bearer',
      (h: string) => ({
        ...withSession(h),
        Authorization: `Bearer ${jwt(300)}`,
      }),
    ],
  ] as Array<[string, (h: string) => Record<string, string>]>)(
    'refuses refresh and logout with %s before any claim or revocation',
    async (_name, headers) => {
      const handle = cookieOf(await login().expect(200));
      transport.mockClear();
      await request(baseUrl)
        .post('/auth/web-session/refresh')
        .set(headers(handle))
        .expect(403);
      await request(baseUrl)
        .post('/auth/web-session/logout')
        .set(headers(handle))
        .expect(403);
      expect(transport).not.toHaveBeenCalled();
      const row = store.sessions.values().next().value as Row;
      expect(row.state).toBe('ACTIVE');
      expect(row.binding.generation).toBe(0);
    },
  );

  it('lets exactly one concurrent refresh win and never calls the provider twice', async () => {
    const handle = cookieOf(await login().expect(200));
    transport.mockClear();
    const results = await Promise.all([
      request(baseUrl)
        .post('/auth/web-session/refresh')
        .set(withSession(handle)),
      request(baseUrl)
        .post('/auth/web-session/refresh')
        .set(withSession(handle)),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
    expect(transport).toHaveBeenCalledTimes(1);
    const loser = results.find((r) => r.status === 401)!;
    expect(loser.headers['set-cookie']).toBeUndefined();
    const winner = results.find((r) => r.status === 200)!;
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${cookieOf(winner)}` })
      .expect(200);
  });

  it('fences a lost provider refresh: no retry, no resurrection', async () => {
    const handle = cookieOf(await login().expect(200));
    transport.mockRejectedValue(new Error('connection reset'));
    await request(baseUrl)
      .post('/auth/web-session/refresh')
      .set(withSession(handle))
      .expect(503);
    expect(transport).toHaveBeenCalledTimes(2);
    const row = store.sessions.values().next().value as Row;
    expect(row.state).toBe('REAUTH_REQUIRED');
    expect(row.credentials).toBeNull();
    await request(baseUrl)
      .post('/auth/web-session/refresh')
      .set(withSession(handle))
      .expect(401);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it('logs out through the revocation locator, including a rotated historical handle', async () => {
    const first = cookieOf(await login().expect(200));
    const rotated = cookieOf(
      await request(baseUrl)
        .post('/auth/web-session/refresh')
        .set(withSession(first))
        .expect(200),
    );
    const logout = await request(baseUrl)
      .post('/auth/web-session/logout')
      .set(withSession(first))
      .expect(204);
    expect(double<string[]>(logout.headers['set-cookie'])[0]).toMatch(
      new RegExp(
        `^${BFF_COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0;`,
      ),
    );
    for (const handle of [first, rotated]) {
      await request(baseUrl)
        .get('/auth/web-session/current')
        .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
        .expect(401);
      await request(baseUrl)
        .post('/auth/web-session/refresh')
        .set(withSession(handle))
        .expect(401);
      await request(baseUrl)
        .post('/bff-fixture/effect')
        .set(withSession(handle))
        .send({})
        .expect(401);
    }
    expect(effect).not.toHaveBeenCalled();
    expect(transport).toHaveBeenCalledTimes(2);
    await request(baseUrl)
      .post('/auth/web-session/logout')
      .set(withSession(rotated))
      .expect(204);
    await request(baseUrl)
      .post('/auth/web-session/logout')
      .set(browser)
      .expect(204);
  });

  it('replaces a presented stale cookie on a new login', async () => {
    const stale = cookieOf(await login().expect(200));
    const again = await request(baseUrl)
      .post('/auth/web-session/login')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${stale}` })
      .send({ email, password: 'correct horse battery' })
      .expect(200);
    const fresh = cookieOf(again);
    expect(fresh).not.toBe(stale);
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${stale}` })
      .expect(401);
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${fresh}` })
      .expect(200);
  });

  it('enforces live account and policy state on the cookie principal at the next boundary', async () => {
    const handle = cookieOf(await login().expect(200));
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      must_change_password: true,
    });
    const current = await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(200);
    expect(current.body.principal.mustChangePassword).toBe(true);
    await request(baseUrl)
      .post('/bff-fixture/effect')
      .set(withSession(handle))
      .send({})
      .expect(403);
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      status: 'suspended',
    });
    await request(baseUrl)
      .get('/auth/web-session/current')
      .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
      .expect(401);
    expect(effect).not.toHaveBeenCalled();
  });

  it('preserves native Bearer intake on ordinary routes and refuses it on web-session routes', async () => {
    const bearer = jwt(300);
    await request(baseUrl)
      .post('/bff-fixture/effect')
      .set('Authorization', `Bearer ${bearer}`)
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledTimes(1);
    for (const path of ['current', 'csrf']) {
      await request(baseUrl)
        .get(`/auth/web-session/${path}`)
        .set({ ...browser, Authorization: `Bearer ${bearer}` })
        .expect(path === 'current' ? 401 : 403);
    }
    await request(baseUrl)
      .post('/auth/web-session/logout')
      .set({ ...browser, Authorization: `Bearer ${bearer}` })
      .expect(403);
  });
});
