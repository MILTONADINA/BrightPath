import { ConfigModule } from '@nestjs/config';
import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import request = require('supertest');
import { CacheService } from '../cache/cache.service';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseEnvelopeService } from '../release-authority/release-envelope.service';
import { BffGlobalIntakeGuard } from './bff-global-intake.guard';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import type { BffSessionMaterial } from './bff-session.store';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { Public } from './public.decorator';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { double } from '../../test/support/test-double';

// AppModule validates production configuration as soon as it is imported.
// Replace only the ConfigModule factory before loading it; nothing below
// compiles AppModule itself, it reuses AppModule's own APP_GUARD providers.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');
afterAll(() => configForRoot.mockRestore());

const ORIGIN = 'https://portal.brightpath.example';
const PROVIDER = 'https://identity.brightpath.example';
const SECRET = 'isolated-guard-order-jwt-test-key';
const effect = jest.fn();

@Controller('guard-order')
@UseGuards(SupabaseGuard)
class GuardOrderController {
  @Post('effect')
  mutate(@Req() req: Request) {
    effect(double<{ sub: string }>(req.user).sub);
    return { ok: true };
  }

  @Get('metered')
  @Throttle({ long: { ttl: 60000, limit: 2 } })
  metered(@Req() req: Request) {
    return { userId: double<{ sub: string }>(req.user).sub };
  }

  @Public()
  @Get('public')
  open() {
    return { ok: true };
  }
}

/**
 * INV-SEC-027 composed in the real order. The global guards are AppModule's
 * own APP_GUARD provider definitions, instantiated by Nest DI in AppModule's
 * declaration order, with only their storage/database dependencies doubled.
 * Every outcome asserted here is order-sensitive: a subscription, forced
 * password or MFA denial on a cookie-only request, or a principal-keyed
 * throttle, can only happen when the cookie intake ran before those guards.
 */
describe('AppModule global guards with portal cookie intake over HTTP', () => {
  const appGuards = (
    Reflect.getMetadata('providers', AppModule) as Array<{
      provide?: unknown;
      useClass?: unknown;
    }>
  ).filter((provider) => provider.provide === APP_GUARD);
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 61),
      encryptionKey: Buffer.alloc(32, 63),
    },
  ]);
  const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
  const users = {
    first: '20000000-0000-4000-8000-0000000000a1',
    second: '20000000-0000-4000-8000-0000000000a2',
  };
  const tenantId = '30000000-0000-4000-8000-0000000000a1';
  const state = {
    subscription: 'active',
    mustChangePassword: false,
    requireMfa: false,
  };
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
  const cache = {
    isAvailable: () => true,
    get: () => Promise.resolve(null),
    set: () => Promise.resolve(undefined),
  };
  // ReleaseAdmissionGuard now delegates to the stage-one release envelope
  // (INV-AUTHZ-032). This composition runs in an unrestricted test runtime,
  // where the guard admits before it reads the envelope, so the envelope is a
  // double that fails the test if it is ever consulted. The guard stays first in
  // AppModule's declaration order, which is what this suite proves around it.
  const releaseEnvelope = {
    precheck: () => {
      throw new Error('the release envelope must not be consulted here');
    },
    admitAtIngress: () =>
      Promise.reject(
        new Error('the release envelope must not be consulted here'),
      ),
  };
  const jwt = (userId: string) => {
    const now = Math.floor(Date.now() / 1000);
    return sign(
      {
        sub: userId,
        role: 'authenticated',
        session_id: randomUUID(),
        email: `${userId}@school.example`,
        iat: now - 5,
        exp: now + 300,
      },
      SECRET,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${PROVIDER}/auth/v1`,
      },
    );
  };
  const sessions = new Map<string, BffSessionMaterial>();
  const handleFor = (userId: string): string => {
    const { handle } = crypto.createHandle();
    const now = Date.now();
    sessions.set(handle, {
      binding: {
        sessionId: randomUUID(),
        userId,
        scope: 'tenant',
        tenantId,
        generation: 0,
      },
      credentials: { accessToken: jwt(userId), refreshToken: 'refresh' },
      idleExpiresAt: new Date(now + 600000),
      absoluteExpiresAt: new Date(now + 3600000),
    });
    return handle;
  };
  const browser = {
    Origin: ORIGIN,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
  };
  const withCookie = (handle: string) => ({
    ...browser,
    Cookie: `${BFF_COOKIE}=${handle}`,
  });
  const withCsrf = (handle: string) => ({
    ...withCookie(handle),
    'X-BP-CSRF': policy.csrfToken(handle),
  });
  let app: INestApplication;
  // Listen on loopback explicitly: an ephemeral listen on `::` lets another
  // worker bind 127.0.0.1 on the same port on macOS, misrouting requests.
  let baseUrl = '';
  const http = () => request(baseUrl);

  async function compose(runtime: BffWebSessionRuntime) {
    const strategy = new SupabaseStrategy(double<PrismaService>(prisma));
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        ThrottlerModule.forRoot({
          throttlers: [
            { name: 'short', ttl: 1000, limit: 1000 },
            { name: 'medium', ttl: 10000, limit: 1000 },
            { name: 'long', ttl: 60000, limit: 1000 },
          ],
        }),
      ],
      controllers: [GuardOrderController],
      providers: [
        ...(appGuards as never[]),
        { provide: BffWebSessionRuntime, useValue: runtime },
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: cache },
        { provide: ReleaseEnvelopeService, useValue: releaseEnvelope },
        { provide: SupabaseStrategy, useValue: strategy },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    const address = (
      app.getHttpServer() as { address: () => AddressInfo }
    ).address();
    baseUrl = `http://127.0.0.1:${address.port}`;
    return strategy;
  }
  async function enabled() {
    const strategy = new SupabaseStrategy(double<PrismaService>(prisma));
    const authenticator = new BffSessionAuthenticator(
      {
        load: (handle: string) => {
          const material = sessions.get(handle);
          return material
            ? Promise.resolve(material)
            : Promise.reject(new Error('unknown handle'));
        },
      },
      strategy,
    );
    await compose(
      double<BffWebSessionRuntime>({
        components: { policy, authenticator },
      }),
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();
    sessions.clear();
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    Object.assign(state, {
      subscription: 'active',
      mustChangePassword: false,
      requireMfa: false,
    });
    prisma.profiles.findUnique.mockImplementation(() =>
      Promise.resolve({
        tenant_id: tenantId,
        status: 'active',
        must_change_password: state.mustChangePassword,
      }),
    );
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
    prisma.tenant_subscription.findUnique.mockImplementation(() =>
      Promise.resolve({
        status: state.subscription,
        current_period_end: null,
      }),
    );
    prisma.tenant_security_settings.findUnique.mockImplementation(() =>
      Promise.resolve({ require_mfa: state.requireMfa }),
    );
    prisma.user_mfa.findFirst.mockResolvedValue(null);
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

  it('declares cookie intake after release admission and before the throttler and policy guards', () => {
    expect(appGuards.map((provider) => provider.useClass)).toEqual([
      ReleaseAdmissionGuard,
      BffGlobalIntakeGuard,
      AppThrottlerGuard,
      SubscriptionGuard,
      MustChangePasswordGuard,
      MfaPolicyGuard,
    ]);
  });

  it('admits a valid cookie-only request through every global guard', async () => {
    await enabled();
    const handle = handleFor(users.first);
    await http()
      .post('/guard-order/effect')
      .set(withCsrf(handle))
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledWith(users.first);
  });

  it.each([
    ['an inactive subscription', 402, 'subscription'],
    ['a forced password change', 403, 'FORCE_PASSWORD_CHANGE'],
    ['mandatory MFA without proof', 403, 'MFA_REQUIRED'],
  ] as Array<[string, number, string]>)(
    'applies %s to the cookie principal before any effect',
    async (_name, status, marker) => {
      await enabled();
      if (marker === 'subscription') state.subscription = 'expired';
      if (marker === 'FORCE_PASSWORD_CHANGE') state.mustChangePassword = true;
      if (marker === 'MFA_REQUIRED') state.requireMfa = true;
      const res = await http()
        .post('/guard-order/effect')
        .set(withCsrf(handleFor(users.first)))
        .send({})
        .expect(status);
      if (marker !== 'subscription')
        expect(JSON.stringify(res.body)).toContain(marker);
      expect(effect).not.toHaveBeenCalled();
    },
  );

  it('meters cookie principals behind one IP separately and shares one budget per principal across credentials', async () => {
    await enabled();
    const first = handleFor(users.first);
    const second = handleFor(users.second);
    const metered = (headers: Record<string, string>) =>
      http().get('/guard-order/metered').set(headers);
    await metered(withCookie(first)).expect(200);
    await metered(withCookie(first)).expect(200);
    await metered(withCookie(first)).expect(429);
    // Same shared-NAT address, different principal: an independent budget.
    const other = await metered(withCookie(second)).expect(200);
    expect(other.body).toEqual({ userId: users.second });
    // The native credential of the first principal shares its budget.
    await metered({ Authorization: `Bearer ${jwt(users.first)}` }).expect(429);
    await metered({ Authorization: `Bearer ${jwt(users.second)}` }).expect(200);
    await metered(withCookie(second)).expect(429);
  });

  it('refuses excess cookie traffic after validating it, without any device-session write', async () => {
    await enabled();
    const handle = handleFor(users.first);
    const metered = () =>
      http().get('/guard-order/metered').set(withCookie(handle));
    await metered().expect(200);
    await metered().expect(200);
    for (const mock of [
      prisma.profiles.findUnique,
      prisma.tenants.findUnique,
      prisma.user_sessions.findMany,
    ])
      mock.mockClear();
    for (let attempt = 0; attempt < 5; attempt += 1)
      await metered().expect(429);
    // Each refused request was validated by the intake (account, tenant and
    // revocation reads) before the principal-keyed throttler refused it...
    expect(prisma.profiles.findUnique).toHaveBeenCalledTimes(5);
    expect(prisma.tenants.findUnique).toHaveBeenCalledTimes(5);
    expect(prisma.user_sessions.findMany).toHaveBeenCalledTimes(5);
    // ...and no cookie request, admitted or refused, wrote anything.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.user_sessions.create).not.toHaveBeenCalled();
    // The native Bearer path still records its device session per request.
    await http()
      .get('/guard-order/metered')
      .set({ Authorization: `Bearer ${jwt(users.second)}` })
      .expect(200);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('refuses a malformed cookie even on a public route while enabled', async () => {
    await enabled();
    const refused = await http()
      .get('/guard-order/public')
      .set(withCookie('not-a-handle'))
      .expect(403);
    expect(refused.body.message).toBe('Web session request refused');
    expect(JSON.stringify(refused.body)).not.toContain('not-a-handle');
    const anonymous = await http().get('/guard-order/public').expect(200);
    expect(anonymous.body).toEqual({ ok: true });
  });

  it('is inert while the runtime is disabled: native Bearer and anonymous public behaviour are unchanged', async () => {
    await compose(BffWebSessionRuntime.disabled());
    const handle = handleFor(users.first);
    await http()
      .get('/guard-order/public')
      .set(withCookie('not-a-handle'))
      .expect(200);
    await http().get('/guard-order/public').expect(200);
    await http()
      .post('/guard-order/effect')
      .set(withCsrf(handle))
      .send({})
      .expect(401);
    expect(effect).not.toHaveBeenCalled();
    await http()
      .post('/guard-order/effect')
      .set('Authorization', `Bearer ${jwt(users.first)}`)
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledWith(users.first);
    // Cookie-only callers fall back to the shared client-address budget while
    // disabled: they are metered by address (then refused by the controller's
    // Bearer guard), and an anonymous caller from that address shares it.
    const cookieOnly = () =>
      http().get('/guard-order/metered').set(withCookie(handle));
    await cookieOnly().expect(401);
    await cookieOnly().expect(401);
    await cookieOnly().expect(429);
    await http().get('/guard-order/metered').expect(429);
    // A verified Bearer principal keeps its own budget at the same address.
    const bearer = () =>
      http()
        .get('/guard-order/metered')
        .set({ Authorization: `Bearer ${jwt(users.second)}` });
    await bearer().expect(200);
    await bearer().expect(200);
    await bearer().expect(429);
  });
});
