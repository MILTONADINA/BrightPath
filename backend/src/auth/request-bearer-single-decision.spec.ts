import { generateKeyPairSync } from 'node:crypto';
import {
  ExecutionContext,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import {
  resolveAuthenticatedTenantId,
  resolveAuthenticatedUserId,
} from '../common/guards/subscription-tenant-resolver';
import { PrismaService } from '../prisma/prisma.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { supabaseJwksCache } from './supabase-jwks.helper';
import { SupabaseStrategy } from './supabase.strategy';
import { verifyRequestBearer } from './supabase-token-verification.helper';

/**
 * A JWKS verification can fail for infrastructure reasons (cache expired and
 * refresh failed / rate-limited), and a later refresh can succeed. Every guard
 * and the Passport strategy must therefore see ONE decision per request.
 */
describe('one bearer verification per request', () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = {
    ...pair.publicKey.export({ format: 'jwk' }),
    kid: 'single',
    alg: 'ES256',
  };
  const originalEnv = { ...process.env };
  let url: string;
  let token: string;
  let now: number;
  let fetchMock: jest.SpyInstance;

  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: {
      findUnique: jest.fn(),
    },
    user_mfa: { findFirst: jest.fn() },
    user_sessions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    // FR-014: the request snapshot also reads live role rows, leaf school and
    // the public user.
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    public_users: { findFirst: jest.fn() },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  // Typed resolution through Nest's container: no casts, real Reflector.
  let asPrisma: PrismaService;
  const reflector = new Reflector();

  const requestWith = (authorization: string) => ({
    headers: { authorization },
  });
  const ctx = (req: object): ExecutionContext =>
    new ExecutionContextHost([req], class Target {}, () => undefined);

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    asPrisma = moduleRef.get(PrismaService);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    // A unique issuer per test gives each test its own JWKS cache.
    url = `https://single-${Math.random().toString(36).slice(2)}.supabase.co`;
    process.env.SUPABASE_URL = url;
    delete process.env.SUPABASE_JWT_SECRET;
    now = Date.now();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    token = sign(
      { sub: 'user-1', session_id: 'session-1', role: 'authenticated' },
      pair.privateKey,
      {
        algorithm: 'ES256',
        keyid: 'single',
        issuer: `${url}/auth/v1`,
        audience: 'authenticated',
        expiresIn: 3600,
      },
    );
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      must_change_password: false,
    });
    prisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: true,
    });
    prisma.user_mfa.findFirst.mockResolvedValue(null);
    prisma.user_sessions.findFirst.mockResolvedValue(null);
    prisma.user_sessions.findMany.mockResolvedValue([]);
    prisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });
    prisma.user_sessions.create.mockResolvedValue({});
    prisma.user_sessions.upsert.mockResolvedValue({});
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.user_roles.findMany.mockResolvedValue([]);
    prisma.organizations.findFirst.mockResolvedValue(null);
    prisma.public_users.findFirst.mockResolvedValue({
      status: 'active',
      deleted_at: null,
      tenant_id: 'tenant-1',
    });
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.restoreAllMocks();
  });

  it('a JWKS outage during the MFA guard cannot be followed by an authenticated request', async () => {
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('jwks outage'))
      .mockResolvedValue(new Response(JSON.stringify({ keys: [jwk] })));
    const mfa = new MfaPolicyGuard(reflector, asPrisma);
    const strategy = new SupabaseStrategy(asPrisma);
    const request = requestWith(`Bearer ${token}`);

    // The infrastructure failure refuses; it is never treated as "no bearer".
    await expect(mfa.canActivate(ctx(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // The refresh rate limit passes and the JWKS is healthy again before the
    // Passport strategy runs for the SAME request: it must still refuse.
    now += 31_000;
    await expect(strategy.validate(request, token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Control: the identical token is valid for a new request, so only the
    // per-request decision (not the token) stopped the bypass above.
    const fresh = requestWith(`Bearer ${token}`);
    await expect(verifyRequestBearer(fresh)).resolves.toMatchObject({
      status: 'verified',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a JWKS outage refuses at the must-change-password guard too', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('outage'));
    const guard = new MustChangePasswordGuard(reflector, asPrisma);

    await expect(
      guard.canActivate(ctx(requestWith(`Bearer ${token}`))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('a JWKS outage refuses the subscription tenant resolution and only demotes the throttle key', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('outage'));
    const request = requestWith(`Bearer ${token}`);

    await expect(
      resolveAuthenticatedTenantId(asPrisma, request),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(resolveAuthenticatedUserId(request)).resolves.toBeUndefined();
  });

  it('every guard and the strategy observe one verification per request', async () => {
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ keys: [jwk] })));
    const keyLookup = jest.spyOn(supabaseJwksCache(`${url}/auth/v1`), 'get');
    const request = requestWith(`Bearer ${token}`);

    await resolveAuthenticatedUserId(request); // throttler
    await resolveAuthenticatedTenantId(asPrisma, request); // subscription
    await new MustChangePasswordGuard(reflector, asPrisma).canActivate(
      ctx(request),
    );
    await expect(
      new MfaPolicyGuard(reflector, asPrisma).canActivate(ctx(request)),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'MFA_REQUIRED' }),
    });
    await new SupabaseStrategy(asPrisma).validate(request, token);

    expect(keyLookup).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('distinguishes no bearer from an unverifiable bearer', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('outage'));
    await expect(verifyRequestBearer({ headers: {} })).resolves.toEqual({
      status: 'absent',
    });
    await expect(
      verifyRequestBearer({ headers: { authorization: 'Basic abc' } }),
    ).resolves.toEqual({ status: 'absent' });
    await expect(
      verifyRequestBearer(requestWith(`Bearer ${token}`)),
    ).resolves.toEqual({ status: 'unverifiable' });
  });
});
