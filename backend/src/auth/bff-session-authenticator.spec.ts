import { UnauthorizedException } from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { sign } from 'jsonwebtoken';
import type { PrismaService } from '../prisma/prisma.service';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { SupabaseStrategy } from './supabase.strategy';
import { supabaseTokenSettings } from './supabase-token-verification.helper';

const user = '20000000-0000-4000-8000-000000000001';
const tenant = '30000000-0000-4000-8000-000000000001';
const sessionId = '40000000-0000-4000-8000-000000000001';
const secret = 'isolated-bff-provider-jwt-key-not-production';
const issuer = 'https://bff-identity.example.test/auth/v1';

function token(changes: Record<string, unknown> = {}, key = secret) {
  const now = Math.floor(Date.now() / 1000);
  const payload: Record<string, unknown> = {
    sub: user,
    session_id: sessionId,
    role: 'authenticated',
    email: 'person@example.test',
    iat: now,
    exp: now + 300,
    iss: issuer,
    aud: 'authenticated',
    ...changes,
  };
  for (const key of Object.keys(payload))
    if (payload[key] === undefined) delete payload[key];
  return sign(payload, key, { algorithm: 'HS256' });
}

describe('BFF intake through the canonical token/live-account validator', () => {
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };
  const profile = {
    tenant_id: tenant,
    status: 'active',
    updated_at: new Date(),
    must_change_password: false,
  };
  const prisma = {
    profiles: { findUnique: jest.fn(), updateMany: jest.fn() },
    tenants: { findUnique: jest.fn() },
    user_sessions: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    // FR-014: the request snapshot also reads live role rows, leaf school,
    // public user, tenant MFA policy and the US-05.4 session elevation.
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    public_users: { findFirst: jest.fn() },
    access_grants: { findMany: async () => [] },
    access_grant_revocations: { findMany: async () => [] },
    tenant_security_settings: { findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const store = { load: jest.fn() };
  const binding = {
    sessionId: '10000000-0000-4000-8000-000000000001',
    userId: user,
    tenantId: tenant,
    scope: 'tenant' as const,
    generation: 0,
  };
  let authenticator: BffSessionAuthenticator;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.SUPABASE_JWT_SECRET = secret;
    // F4: the legacy HS256 secret is admitted only by this explicit opt-in.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    process.env.SUPABASE_URL = 'https://bff-identity.example.test';
    prisma.profiles.findUnique.mockResolvedValue(profile);
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.user_sessions.findMany.mockResolvedValue([]);
    prisma.user_roles.findMany.mockResolvedValue([]);
    prisma.organizations.findFirst.mockResolvedValue(null);
    prisma.public_users.findFirst.mockResolvedValue({
      status: 'active',
      deleted_at: null,
      tenant_id: tenant,
    });
    prisma.tenant_security_settings.findUnique.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.user_sessions.updateMany.mockResolvedValue({ count: 1 });
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
    store.load.mockResolvedValue({
      binding,
      credentials: { accessToken: token(), refreshToken: 'refresh-canary' },
    });
    authenticator = new BffSessionAuthenticator(
      store,
      new SupabaseStrategy(prisma as unknown as PrismaService),
    );
  });
  afterAll(() => {
    if (previous.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = previous.secret;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
  });

  it('returns the canonical principal only after both durable checks and live validation', async () => {
    const principal = await authenticator.authenticate('opaque-test-handle');
    expect(principal).toMatchObject({
      userId: user,
      tenant_id: tenant,
      sessionId,
      mustChangePassword: false,
    });
    expect(store.load).toHaveBeenCalledTimes(2);
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: user } }),
    );
    expect(JSON.stringify(principal)).not.toContain('refresh-canary');
    expect(JSON.stringify(principal)).not.toContain(
      (await store.load()).credentials.accessToken,
    );
  });

  it.each([
    { iss: 'https://other.example.test/auth/v1' },
    { aud: 'anon' },
    { role: 'anon' },
    { sub: undefined },
    { exp: undefined },
    { session_id: undefined },
    { session_id: '' },
    { exp: 1 },
    { iat: Math.floor(Date.now() / 1000) + 3600 },
    { nbf: Math.floor(Date.now() / 1000) + 3600 },
  ])(
    'rejects invalid provider claims before account access (%#)',
    async (changes) => {
      store.load.mockResolvedValue({
        binding,
        credentials: {
          accessToken: token(changes),
          refreshToken: 'refresh-canary',
        },
      });
      await expect(authenticator.authenticate('handle')).rejects.toThrow(
        'Invalid provider session',
      );
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    },
  );

  it.each(['', 'not-a-jwt', 'x'.repeat(16385), token({}, 'other-key')])(
    'rejects malformed, oversized or wrongly signed tokens (%#)',
    async (accessToken) => {
      store.load.mockResolvedValue({
        binding,
        credentials: { accessToken, refreshToken: 'refresh-canary' },
      });
      await expect(authenticator.authenticate('handle')).rejects.toThrow(
        'Invalid provider session',
      );
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    },
  );

  it('pins verification configuration at construction just like native Passport', async () => {
    process.env.SUPABASE_JWT_SECRET = 'changed-after-construction';
    process.env.SUPABASE_URL = 'https://changed.example.test';
    await expect(authenticator.authenticate('handle')).resolves.toMatchObject({
      userId: user,
    });
  });

  it('freezes verification settings and refuses a differently signed algorithm', async () => {
    const settings = supabaseTokenSettings();
    expect(Object.isFrozen(settings)).toBe(true);
    expect(Object.isFrozen(settings.algorithms)).toBe(true);
    expect(() => settings.algorithms.push('HS256')).toThrow(TypeError);
    const accessToken = sign(
      { sub: user, session_id: sessionId, role: 'authenticated' },
      secret,
      { algorithm: 'HS512', issuer, audience: 'authenticated', expiresIn: 300 },
    );
    store.load.mockResolvedValue({
      binding,
      credentials: { accessToken, refreshToken: 'refresh' },
    });
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'Invalid provider session',
    );
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('revalidates account status on each request', async () => {
    await authenticator.authenticate('handle');
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      status: 'suspended',
    });
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'Account is not active',
    );
  });

  it('honors tenant shutdown and provider-session revocation', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'decommissioned',
      is_active: false,
    });
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'no longer active',
    );
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.user_sessions.findMany.mockResolvedValue([
      { session_token: sessionId, is_active: false, ended_at: new Date() },
    ]);
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'signed out',
    );
  });

  it('denies a token bound to another stored user or a changed live tenant', async () => {
    store.load.mockResolvedValueOnce({
      binding: { ...binding, userId: 'another-user' },
      credentials: { accessToken: token(), refreshToken: 'refresh' },
    });
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'identity changed',
    );
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile,
      tenant_id: 'another-tenant',
    });
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'identity changed',
    );
  });

  it('denies logout during asynchronous account validation', async () => {
    store.load
      .mockResolvedValueOnce({
        binding,
        credentials: { accessToken: token(), refreshToken: 'refresh' },
      })
      .mockRejectedValueOnce(new UnauthorizedException('Session revoked'));
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'Session revoked',
    );
  });

  it.each([
    { generation: 1 },
    { sessionId: 'changed' },
    { userId: 'changed' },
    { tenantId: 'changed' },
    { scope: 'identity' },
  ])(
    'denies a changed durable binding after account validation (%#)',
    async (changed) => {
      store.load
        .mockResolvedValueOnce({
          binding,
          credentials: { accessToken: token(), refreshToken: 'refresh' },
        })
        .mockResolvedValueOnce({
          binding: { ...binding, ...changed },
          credentials: { accessToken: token(), refreshToken: 'refresh' },
        });
      await expect(authenticator.authenticate('handle')).rejects.toThrow(
        'changed during validation',
      );
    },
  );

  it('does not reach token/account validation when durable custody fails', async () => {
    store.load.mockRejectedValue(new UnauthorizedException('Storage refused'));
    await expect(authenticator.authenticate('handle')).rejects.toThrow(
      'Storage refused',
    );
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('propagates PendingMigrationException from store.load without reaching account validation', async () => {
    store.load.mockRejectedValue(
      new PendingMigrationException(
        'Web session storage',
        '20260906020000_durable_bff_sessions.sql',
      ),
    );
    await expect(authenticator.authenticate('handle')).rejects.toBeInstanceOf(
      PendingMigrationException,
    );
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------- BPA-SESSION-CUSTODY D3
import { ForbiddenException } from '@nestjs/common';
import { BffSessionCrypto as Crypto34 } from './bff-session-crypto.helper';
import {
  BFF_COOKIE as COOKIE34,
  BffHttpPolicy as Policy34,
} from './bff-http-policy.helper';
import {
  classifyCredentialPresentation as classify34,
  evaluateCredentialAuthority as authority34,
} from '../common/session-custody/credential-authority.helper';

describe('BPA-SESSION-CUSTODY D3 single credential authority at intake', () => {
  it('BPA-SESSION-CUSTODY D3 BP-BLUEPRINT-0153-AC-001: cookie plus Bearer is rejected as ambiguous and one credential authority holds whatever custody is proposed', () => {
    const crypto34 = new Crypto34('k1', [
      {
        id: 'k1',
        handleKey: Buffer.alloc(32, 3),
        encryptionKey: Buffer.alloc(32, 5),
      },
    ]);
    const policy34 = new Policy34(
      'https://portal.brightpath.example',
      3600,
      crypto34,
    );
    const handle34 = crypto34.createHandle().handle;
    const headers = {
      cookie: `${COOKIE34}=${handle34}`,
      authorization: 'Bearer provider-access-token',
    };
    const req = {
      method: 'GET',
      headers,
      rawHeaders: Object.entries(headers).flat(),
    };
    expect(
      classify34({ hasSessionCookie: true, hasAuthorizationHeader: true }),
    ).toBe('ambiguous');
    expect(() => policy34.sessionHandle(req as never)).toThrow(
      ForbiddenException,
    );
    // Cookie alone resolves to the one BFF authority.
    const cookieOnly = { cookie: headers.cookie };
    expect(
      policy34.sessionHandle({
        method: 'GET',
        headers: cookieOnly,
        rawHeaders: Object.entries(cookieOnly).flat(),
      } as never),
    ).toBe(handle34);
    // A proposed native design never adds a second portal authority.
    expect(
      authority34([
        {
          surface: 'portal',
          kind: 'bff_server_session',
          location: 'bff_sessions',
          holdsProviderCredential: true,
        },
        {
          surface: 'portal',
          kind: 'browser_storage',
          location: 'localStorage',
          holdsProviderCredential: true,
        },
      ]).violations.map((v) => v.reason),
    ).toEqual(['forbidden_store']);
  });
});
