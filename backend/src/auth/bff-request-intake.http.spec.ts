import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import type { CacheService } from '../cache/cache.service';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { Public } from './public.decorator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffHttpPolicy, BFF_COOKIE } from './bff-http-policy.helper';
import {
  BffRequestIntakeGuard,
  hasValidatedBffPrincipal,
} from './bff-request-intake.guard';

const origin = 'https://portal.brightpath.example';
const provider = 'https://identity.brightpath.example';
const secret = 'isolated-http-jwt-test-key-not-production';
const userId = '20000000-0000-4000-8000-000000000001';
const tenantId = '30000000-0000-4000-8000-000000000001';
const sessionId = '40000000-0000-4000-8000-000000000001';
const effect = jest.fn();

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

  @Public()
  @Post('public')
  publicEffect() {
    effect();
    return { ok: true };
  }
}

/** Real Nest/Express/Passport/guards and crypto; account/store DBs are test doubles.
 * This composition is a wiring contract, NOT evidence AppModule is activated.
 * The harness is shared by every describe below through installIntakeHarness().
 */
let app: INestApplication;
let bearer: string;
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
const policy = new BffHttpPolicy(origin, 3600, crypto);
const handle = crypto.createHandle().handle;
const store = { load: jest.fn() };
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
  access_grants: { findMany: async () => [] },
  access_grant_revocations: { findMany: async () => [] },
  tenant_security_settings: { findUnique: jest.fn() },
  user_mfa: { findFirst: jest.fn() },
  // FR-014: the request snapshot also reads live role rows, leaf school, the
  // public user and the US-05.4 session elevation ($queryRaw).
  user_roles: { findMany: jest.fn() },
  organizations: { findFirst: jest.fn() },
  public_users: { findFirst: jest.fn() },
  // FR-011: SupabaseGuard admits a tenant session only after the archive
  // lifecycle check (no transition = a live, unarchived tenant).
  tenant_lifecycle_transitions: { findFirst: jest.fn() },
  $queryRaw: jest.fn(),
  $executeRaw: jest.fn(),
  $transaction: jest.fn(),
};
const profile = {
  tenant_id: tenantId,
  status: 'active',
  must_change_password: false,
};
const headers = (overrides: Record<string, string> = {}) => ({
  Cookie: `${BFF_COOKIE}=${handle}`,
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
  'X-BP-CSRF': policy.csrfToken(handle),
  ...overrides,
});

function installIntakeHarness(): void {
  beforeEach(async () => {
    jest.resetAllMocks();
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
    process.env.SUPABASE_URL = provider;
    bearer = sign(
      { sub: userId, role: 'authenticated', session_id: sessionId },
      secret,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${provider}/auth/v1`,
        expiresIn: 300,
      },
    );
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
    prisma.user_roles.findMany.mockResolvedValue([]);
    prisma.organizations.findFirst.mockResolvedValue(null);
    prisma.public_users.findFirst.mockResolvedValue({
      status: 'active',
      deleted_at: null,
      tenant_id: tenantId,
    });
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.tenant_lifecycle_transitions.findFirst.mockResolvedValue(null);
    store.load.mockResolvedValue({
      binding: {
        sessionId: '10000000-0000-4000-8000-000000000001',
        userId,
        tenantId,
        scope: 'tenant',
        generation: 0,
      },
      credentials: {
        accessToken: bearer,
        refreshToken: 'private-refresh-canary',
      },
    });
    const db = prisma as unknown as PrismaService;
    const strategy = new SupabaseStrategy(db);
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BoundaryController],
      providers: [
        { provide: SupabaseStrategy, useValue: strategy },
        // SupabaseGuard's archive admission store; absent it fails closed.
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    // An unrelated upstream component's object is not BFF authentication proof.
    app.use((req: Request, _res: unknown, next: () => void) => {
      if (req.headers['x-fixture-spoof-user'] === 'yes') {
        req.user = { sub: userId, userId, tenant_id: tenantId };
      }
      next();
    });
    const reflector = app.get(Reflector);
    app.useGlobalGuards(
      new BffRequestIntakeGuard(
        policy,
        new BffSessionAuthenticator(store, strategy),
      ),
      new SubscriptionGuard(reflector, db, {
        isAvailable: () => true,
        get: async () => null,
        set: async () => undefined,
      } as unknown as CacheService),
      new MustChangePasswordGuard(reflector, db),
      new MfaPolicyGuard(reflector, db),
    );
    await app.init();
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
}

describe('BFF request intake composed before global policy guards over HTTP', () => {
  installIntakeHarness();

  it('authenticates a real HTTP cookie request before all global policy checks', async () => {
    const result = await request(app.getHttpServer())
      .get('/bff-fixture/principal')
      .set(headers())
      .expect(200);
    expect(result.body).toEqual({ userId, tenantId });
    expect(result.headers['cache-control']).toBe('private, no-store');
    expect(result.headers['vercel-cdn-cache-control']).toBe('no-store');
    expect(JSON.stringify(result.body)).not.toContain(bearer);
    expect(store.load).toHaveBeenCalledTimes(2);
    expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: tenantId } }),
    );
    expect(prisma.tenant_security_settings.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: tenantId } }),
    );
  });

  it('admits a valid mutation through controller authentication', async () => {
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['csrf', { 'X-BP-CSRF': 'A'.repeat(43) }],
    ['origin', { Origin: 'https://evil.example' }],
    ['metadata', { 'Sec-Fetch-Site': 'same-site' }],
    ['mixed credentials', { Authorization: 'Bearer native-canary' }],
    [
      'duplicate cookie',
      { Cookie: `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${handle}` },
    ],
  ] as Array<[string, Record<string, string>]>)(
    'rejects %s before store lookup or effects, including public routes',
    async (_name, invalid) => {
      for (const path of ['effect', 'public']) {
        await request(app.getHttpServer())
          .post(`/bff-fixture/${path}`)
          .set(headers(invalid))
          .send({})
          .expect(403);
      }
      expect(store.load).not.toHaveBeenCalled();
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(effect).not.toHaveBeenCalled();
    },
  );

  it('enforces live subscription revocation on the next request', async () => {
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(201);
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      status: 'suspended',
      current_period_end: null,
    });
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(402);
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('enforces forced-password policy before the effect', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      must_change_password: true,
    });
    const result = await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(403);
    expect(result.body.code).toBe('FORCE_PASSWORD_CHANGE');
    expect(effect).not.toHaveBeenCalled();
  });

  it('enforces mandatory MFA on a cookie principal before the effect', async () => {
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: true,
    });
    const result = await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(403);
    expect(result.body.code).toBe('MFA_REQUIRED');
    expect(effect).not.toHaveBeenCalled();
  });

  it('fails closed when MFA authority is unavailable', async () => {
    prisma.tenant_security_settings.findUnique.mockRejectedValue(
      new Error('fixture outage'),
    );
    // FR-014: the MFA policy is part of the ONE request snapshot, which the
    // BFF intake takes while validating the cookie principal. An unreadable
    // snapshot therefore fails closed at that first boundary (401, generic
    // message) before any later guard or the effect runs.
    const result = await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(401);
    expect(JSON.stringify(result.body)).not.toContain('fixture outage');
    expect(effect).not.toHaveBeenCalled();
  });

  it.each([
    { 'x-sync-user-id': 'wrong-user' },
    { 'x-tenant-id': 'wrong-tenant' },
  ])('preserves the controller sync identity binding %#', async (mismatch) => {
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers(mismatch))
      .send({})
      .expect(403);
    expect(effect).not.toHaveBeenCalled();
  });

  it('honours account suspension before any policy or business effect', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      status: 'suspended',
    });
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(401);
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    expect(effect).not.toHaveBeenCalled();
  });

  it('preserves actual native Passport Bearer validation without browser headers', async () => {
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set('Authorization', `Bearer ${bearer}`)
      .send({})
      .expect(201);
    expect(store.load).not.toHaveBeenCalled();
    expect(effect).toHaveBeenCalledTimes(1);
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set('Authorization', 'Bearer invalid')
      .send({})
      .expect(401);
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it('does not trust an arbitrary principal-shaped request object', () => {
    expect(
      hasValidatedBffPrincipal({
        user: { sub: userId },
        bffAuthenticated: true,
      } as unknown as Request),
    ).toBe(false);
  });

  it('does not let an unregistered upstream user object bypass Passport', async () => {
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set('x-fixture-spoof-user', 'yes')
      .send({})
      .expect(401);
    expect(effect).not.toHaveBeenCalled();
  });
});

// Feature 51 D4 anchor (US-51.3): ambiguous credentials fail closed.
describe('BPB-API-AUTHORITY journey', () => {
  installIntakeHarness();

  it('BP-BLUEPRINT-0383-AC-001 rejects cookie plus bearer, spoofed origin and forwarded headers and a missing CSRF value before credential selection and mutation', async () => {
    const { 'X-BP-CSRF': _omitted, ...withoutCsrf } = headers();
    const ambiguous: Array<[string, Record<string, string>]> = [
      ['cookie plus bearer', headers({ Authorization: `Bearer ${bearer}` })],
      [
        'spoofed origin with matching forwarded headers',
        headers({
          Origin: 'https://evil.example',
          'X-Forwarded-Host': 'evil.example',
          'X-Forwarded-Proto': 'https',
          Forwarded: 'host=evil.example;proto=https',
        }),
      ],
      [
        'forwarded headers naming the configured origin with a foreign Origin',
        headers({
          Origin: 'https://portal.brightpath.example.evil.example',
          'X-Forwarded-Host': 'portal.brightpath.example',
          Forwarded: 'host=portal.brightpath.example;proto=https',
        }),
      ],
      ['missing CSRF value', withoutCsrf],
    ];
    for (const [, invalid] of ambiguous) {
      for (const path of ['effect', 'public']) {
        const result = await request(app.getHttpServer())
          .post(`/bff-fixture/${path}`)
          .set(invalid)
          .send({})
          .expect(403);
        // Coarse denial: nothing names the failing signal or echoes a credential.
        expect(JSON.stringify(result.body)).not.toContain(bearer);
        expect(JSON.stringify(result.body)).not.toContain(handle);
        expect(result.headers['set-cookie']).toBeUndefined();
      }
    }
    // Rejected before the cookie credential was selected or a principal derived.
    expect(store.load).not.toHaveBeenCalled();
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.user_sessions.findMany).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    // And no mutation ran on either the authenticated or the public route.
    expect(effect).not.toHaveBeenCalled();
    // The configured exact origin still admits the unmodified request.
    await request(app.getHttpServer())
      .post('/bff-fixture/effect')
      .set(headers())
      .send({})
      .expect(201);
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
