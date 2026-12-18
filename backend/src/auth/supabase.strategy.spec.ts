import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { generateKeyPairSync } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { SupabaseStrategy } from './supabase.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { atTimestampVersion } from '../common/timestamp-version';
import {
  admittedLegacyHs256Secret,
  jwksValidationMode,
} from './jwks-validation-flag.helper';
import { JWKS_REFRESH_INTERVAL_MS } from './supabase-jwks.helper';

describe('SupabaseStrategy', () => {
  let strategy: SupabaseStrategy;

  const mockPrisma = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    // The strategy now refuses a decommissioned tenant (tenant-active.guard.ts);
    // an active tenant is the default so existing cases are unaffected.
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: { findUnique: jest.fn() },
    // FR-014: the strategy decides on the request snapshot, which also reads
    // the principal's live role rows, leaf school and public user.
    user_roles: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        deleted_at: null,
        tenant_id: 'tenant-1',
      }),
    },
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      upsert: jest.fn().mockResolvedValue({}),
    },
  };

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = 'test-secret';
    // F4: the legacy HS256 secret is admitted only by this explicit opt-in.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    // SEC-5: SUPABASE_URL is now a hard boot requirement (issuer validation).
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    strategy = module.get<SupabaseStrategy>(SupabaseStrategy);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(mockPrisma),
    );
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    mockPrisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.tenant_security_settings.findUnique.mockResolvedValue(null);
    mockPrisma.user_sessions.findMany.mockResolvedValue([]);
    mockPrisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.user_sessions.findFirst.mockResolvedValue(null);
    mockPrisma.$queryRaw.mockResolvedValue([]);
  });

  it('REGRESSION: refuses a caller whose tenant has been decommissioned', async () => {
    // The platform "remove this school" button flips tenants.status/is_active.
    // Nothing read those columns, so a terminated school's staff, parents and
    // students kept authenticating and reading and writing all of its data.
    // This pins the WIRING — tenant-active.guard.spec.ts pins the rule itself.
    mockPrisma.tenants.findUnique.mockResolvedValueOnce({
      status: 'decommissioned',
      is_active: false,
    });

    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).rejects.toThrow(/no longer active/i);
  });

  it('should validate JWT token and return user with tenant_id', async () => {
    const result = await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
    });

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.email).toBe('test@example.com');
    expect(result.tenant_id).toBe('tenant-1');
  });

  it('executes ordinary requests as the active impersonation target', async () => {
    const sessionId = '123e4567-e89b-42d3-a456-426614174000';
    mockPrisma.$queryRaw.mockImplementation(
      async (query: Prisma.Sql | TemplateStringsArray) => {
        // SEC-005: account assurance is read before impersonation, even without
        // a provider session id. Do not treat that Prisma.sql object as a tag.
        const sql = 'sql' in query ? query.sql : query.join('?');
        if (sql.includes('auth.mfa_factors')) {
          return [{ has_verified_factor: false }];
        }
        return sql.includes('FROM user_roles')
          ? // INV-SEC-059: the support actor still holds a covering admin row.
            [
              {
                role: 'admin',
                tenant_id: 'target-tenant',
                organization_id: null,
              },
            ]
          : [
              {
                target_user_id: 'target-123',
                tenant_id: 'target-tenant',
                email: 'target@example.test',
                status: 'active',
                target_organization_id: null,
                // Feature 82 FR-011: an active elevation always carries an expiry.
                expires_at: new Date(Date.now() + 30 * 60_000),
              },
            ];
      },
    );

    const result = await strategy.validate(
      {
        headers: { 'x-impersonation-token': `impersonation_${sessionId}` },
        method: 'GET',
        originalUrl: '/api/v1/students',
      },
      {
        sub: 'support-actor',
        email: 'support@example.test',
        role: 'authenticated',
      },
    );

    expect(result).toMatchObject({
      sub: 'target-123',
      userId: 'target-123',
      email: 'target@example.test',
      tenant_id: 'target-tenant',
      actorSub: 'support-actor',
      impersonationSessionId: sessionId,
    });
  });

  it('keeps impersonation lifecycle routes on the original actor', async () => {
    const result = await strategy.validate(
      {
        headers: {
          'x-impersonation-token':
            'impersonation_123e4567-e89b-42d3-a456-426614174000',
        },
        originalUrl: '/api/v1/auth/impersonation/logs',
      },
      {
        sub: 'support-actor',
        email: 'support@example.test',
        role: 'authenticated',
      },
    );

    expect(result.sub).toBe('support-actor');
    // SEC-005 still checks the actor's provider factors; only impersonation
    // session/authority reads must be absent on lifecycle routes.
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('FROM auth.mfa_factors'),
        values: ['support-actor'],
      }),
    );
    expect(mockPrisma.$queryRaw.mock.calls[0][0].sql).toContain(
      "f.status = 'verified'",
    );
    expect(mockPrisma.$queryRaw.mock.calls[0][0].sql).not.toContain(
      'impersonation_logs',
    );
  });

  it('centrally registers a direct-Supabase client session on first API use', async () => {
    await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
      session_id: 'flutter-session',
      iat: 1_786_348_801,
      exp: 1_786_352_401,
    });

    // Applied-schema write: a DB advisory lock serializes update-then-create;
    // no pending compound-unique selector is named.
    expect(mockPrisma.user_sessions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'user-123',
        tenant_id: 'tenant-1',
        session_token: 'flutter-session',
      }),
    });
    expect(mockPrisma.user_sessions.upsert).not.toHaveBeenCalled();
  });

  it('rejects an explicitly revoked Supabase device session', async () => {
    mockPrisma.user_sessions.findMany.mockResolvedValue([
      {
        session_token: 'revoked-session-fixture',
        is_active: false,
        ended_at: new Date(),
      },
    ]);

    await expect(
      strategy.validate({
        sub: 'revoked-session-user',
        email: 'revoked-session@example.com',
        role: 'authenticated',
        session_id: 'revoked-session-fixture',
        iat: 1_786_729_200,
      }),
    ).rejects.toThrow('This session has been signed out');
    expect(mockPrisma.user_sessions.create).not.toHaveBeenCalled();
  });

  it('should handle missing email in payload', async () => {
    const result = await strategy.validate({
      sub: 'user-123',
      role: 'authenticated',
    });

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.tenant_id).toBe('tenant-1');
  });

  it('should fail closed (reject) when profile lookup throws', async () => {
    mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));

    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).rejects.toThrow('Unable to verify account');
  });

  it('should reject anonymous (anon) tokens', async () => {
    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'anon',
      }),
    ).rejects.toThrow('not authenticated');
  });

  it('should reject tokens with a missing role claim', async () => {
    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
      }),
    ).rejects.toThrow('not authenticated');
  });

  it('should configure issuer from SUPABASE_URL and audience "authenticated"', async () => {
    const origUrl = process.env.SUPABASE_URL;
    process.env.SUPABASE_URL = 'https://proj.supabase.co/';
    try {
      const s = new SupabaseStrategy(mockPrisma as never);
      const verification = jest.spyOn(jwt, 'verify');
      const token = jwt.sign(
        { sub: 'verified-user', role: 'authenticated' },
        'test-secret',
        {
          algorithm: 'HS256',
          audience: 'authenticated',
          issuer: 'https://proj.supabase.co/auth/v1',
          expiresIn: 300,
        },
      );
      try {
        await s.validate(
          { headers: { authorization: `Bearer ${token}` } } as never,
          token,
        );
        const opts = verification.mock.calls[0][2];
        expect(opts?.audience).toBe('authenticated');
        expect(opts?.issuer).toBe('https://proj.supabase.co/auth/v1');
        expect(opts?.algorithms).toEqual(['HS256']);
      } finally {
        verification.mockRestore();
      }
    } finally {
      if (origUrl !== undefined) process.env.SUPABASE_URL = origUrl;
      else delete process.env.SUPABASE_URL;
    }
  });

  it('authenticates an ES256 bearer through the real Passport callback and account boundary', async () => {
    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          keys: [
            {
              ...pair.publicKey.export({ format: 'jwk' }),
              kid: 'native-key',
              alg: 'ES256',
            },
          ],
        }),
      ),
    );
    const token = jwt.sign(
      { sub: 'native-user', role: 'authenticated' },
      pair.privateKey,
      {
        algorithm: 'ES256',
        keyid: 'native-key',
        audience: 'authenticated',
        issuer: 'https://test-project.supabase.co/auth/v1',
        expiresIn: 300,
      },
    );
    try {
      const result = new Promise((resolve, reject) => {
        strategy.success = resolve;
        strategy.error = reject;
        strategy.fail = () => reject(new Error('Bearer rejected'));
      });
      strategy.authenticate({
        headers: { authorization: `Bearer ${token}` },
      } as never);
      await expect(result).resolves.toMatchObject({
        sub: 'native-user',
        tenant_id: 'tenant-1',
      });
      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'native-user' } }),
      );
    } finally {
      fetchMock.mockRestore();
    }
  });

  it.each([
    { query: { access_token: 'provider-token' } },
    { body: { access_token: 'provider-token' } },
    {
      body: { access_token: { sub: 'unverified-user', role: 'authenticated' } },
    },
    {
      query: {
        access_token: { sub: 'unverified-user', role: 'authenticated' },
      },
    },
    { body: { access_token: ['unverified-token'] } },
    { query: { access_token: ['unverified-token'] } },
  ])(
    'rejects every non-header token shape through the Passport callback: %j',
    async (source) => {
      const result = new Promise((_resolve, reject) => {
        strategy.success = () => reject(new Error('Unexpected authentication'));
        strategy.error = reject;
      });
      strategy.authenticate({ headers: {}, ...source } as never);
      await expect(result).rejects.toThrow(
        'Bearer authorization header required',
      );
    },
  );

  it('fails fast at boot when no Supabase URL is configured (SEC-5)', () => {
    const origUrl = process.env.SUPABASE_URL;
    const origVite = process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    try {
      expect(() => new SupabaseStrategy(mockPrisma as any)).toThrow(
        'SUPABASE_URL environment variable is required',
      );
    } finally {
      if (origUrl !== undefined) process.env.SUPABASE_URL = origUrl;
      if (origVite !== undefined) process.env.VITE_SUPABASE_URL = origVite;
    }
  });

  // =========================================================================
  // Additional coverage: missing sub, locked accounts, auto-unlock
  // =========================================================================

  it('should throw UnauthorizedException when sub is missing', async () => {
    await expect(
      strategy.validate({ email: 'test@example.com' }),
    ).rejects.toThrow('Invalid token: missing user ID');
  });

  it('should throw UnauthorizedException for locked account within 30 min', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      updated_at: new Date(), // just locked
    });

    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).rejects.toThrow('Account is locked');
  });

  it('should auto-unlock account after 30 minutes', async () => {
    const thirtyOneMinutesAgo = new Date(Date.now() - 31 * 60 * 1000);
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      updated_at: thirtyOneMinutesAgo,
    });
    const result = await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
    });

    expect(result.userId).toBe('user-123');
    expect(mockPrisma.profiles.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'user-123',
        tenant_id: 'tenant-1',
        status: 'locked',
        updated_at: atTimestampVersion(thirtyOneMinutesAgo),
      },
      data: { status: 'active' },
    });
  });

  it('keeps a 60-minute tenant lock active at minute 31', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      updated_at: new Date(Date.now() - 31 * 60 * 1000),
    });
    mockPrisma.tenant_security_settings.findUnique.mockResolvedValue({
      max_login_attempts: 5,
      lockout_duration_minutes: 60,
    });

    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).rejects.toThrow('Account is locked');
    expect(mockPrisma.profiles.updateMany).not.toHaveBeenCalled();
  });

  it('auto-unlocks a 60-minute tenant lock after minute 60', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      updated_at: new Date(Date.now() - 61 * 60 * 1000),
    });
    mockPrisma.tenant_security_settings.findUnique.mockResolvedValue({
      max_login_attempts: 5,
      lockout_duration_minutes: 60,
    });
    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).resolves.toMatchObject({ userId: 'user-123' });
    expect(mockPrisma.profiles.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'user-123',
        tenant_id: 'tenant-1',
        status: 'locked',
        updated_at: { gte: expect.any(Date), lt: expect.any(Date) },
      },
      data: { status: 'active' },
    });
  });

  it('preserves a concurrent fresh lock when the stale CAS loses', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'locked',
      updated_at: new Date(Date.now() - 61 * 60 * 1000),
    });
    mockPrisma.profiles.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      }),
    ).rejects.toThrow('Account lock changed');
  });

  it('should return null tenant_id when profile does not exist', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);

    const result = await strategy.validate({
      sub: 'user-999',
      email: 'test@example.com',
      role: 'authenticated',
    });

    expect(result.tenant_id).toBeNull();
  });

  it('should include appMetadata and userMetadata in return', async () => {
    const result = await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
      app_metadata: { provider: 'google' },
      user_metadata: { name: 'Test' },
    });

    expect(result.appMetadata).toEqual({ provider: 'google' });
    expect(result.userMetadata).toEqual({ name: 'Test' });
  });

  it('preserves provider-signed iat and AMR claims for step-up proof', async () => {
    const amr = [{ method: 'password', timestamp: 1_786_729_200 }];
    const result = await strategy.validate({
      sub: 'reauth-claims-user',
      email: 'reauth-claims@example.com',
      role: 'authenticated',
      iat: 1_786_729_200,
      amr,
    });

    expect(result).toMatchObject({
      sub: 'reauth-claims-user',
      iat: 1_786_729_200,
      amr,
    });
  });

  it('supports JWKS-only verification when SUPABASE_JWT_SECRET is not set', () => {
    delete process.env.SUPABASE_JWT_SECRET;
    try {
      // Construction must not require the legacy HS256 secret.
      expect(() => new SupabaseStrategy(mockPrisma as never)).not.toThrow();
    } finally {
      process.env.SUPABASE_JWT_SECRET = 'test-secret'; // restore
    }
  });

  // Branch coverage: L67 arm=1 — lockTime is falsy
  describe('validate branch: no lock time', () => {
    it('should handle undefined lockTime in account lock check', async () => {
      // A locked profile with no lock timestamp counts as locked "just now":
      // access is refused and no auto-unlock write is attempted.
      mockPrisma.profiles.findUnique.mockResolvedValueOnce({
        tenant_id: 'tenant-1',
        status: 'locked',
        updated_at: null,
      });
      await expect(
        strategy.validate({
          sub: 'user-123',
          email: 'test@test.com',
          role: 'authenticated',
        }),
      ).rejects.toThrow(
        new UnauthorizedException(
          'Account is locked due to too many failed login attempts. Please try again later or contact your administrator.',
        ),
      );
      expect(mockPrisma.profiles.updateMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // R4-06: suspended/archived/disabled accounts must be rejected server-side.
  // An existing valid Supabase JWT must NOT retain API access once the account
  // is de-provisioned (the suspended/archived gate previously lived ONLY in the
  // portal SPA, which never runs for Flutter or direct API callers).
  // =========================================================================
  describe('R4-06: disabled account enforcement', () => {
    it.each(['suspended', 'archived', 'disabled'])(
      'rejects a %s account holding a valid token',
      async (status) => {
        mockPrisma.profiles.findUnique.mockResolvedValue({
          tenant_id: 'tenant-1',
          status,
        });

        await expect(
          strategy.validate({
            sub: 'user-123',
            email: 'test@example.com',
            role: 'authenticated',
          }),
        ).rejects.toThrow('Account is not active');
      },
    );

    it('still allows an active account through', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        status: 'active',
      });

      const result = await strategy.validate({
        sub: 'user-123',
        email: 'test@example.com',
        role: 'authenticated',
      });

      expect(result.userId).toBe('user-123');
      expect(result.tenant_id).toBe('tenant-1');
    });
  });

  // L67 arm=1 — lockTime is falsy (profile.updated_at missing)
  describe('validate — locked account without updated_at', () => {
    it('should handle locked profile without updated_at (minutesSinceLock=0)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        status: 'locked',
        // no updated_at field
      });
      await expect(
        strategy.validate({
          sub: 'user-locked',
          email: 'locked@test.com',
          role: 'authenticated',
        }),
      ).rejects.toThrow('locked');
    });
  });

  // Feature 80 US-80.2 / BP-BLUEPRINT-0428-AC-001 (D3 anchor), FR-009 enforce mode.
  it('validates tokens through provider signing keys, holds no invented JWT secret and recovers after provider key rotation', async () => {
    const INVENTED_SECRET = 'invented-shared-secret-canary-0428';
    const ISSUER_ORIGIN = 'https://rotation-0428.supabase.co';
    const issuer = `${ISSUER_ORIGIN}/auth/v1`;
    const saved = {
      mode: process.env.AUTH_JWKS_VALIDATION,
      secret: process.env.SUPABASE_JWT_SECRET,
      url: process.env.SUPABASE_URL,
    };
    process.env.AUTH_JWKS_VALIDATION = 'enforce';
    process.env.SUPABASE_JWT_SECRET = INVENTED_SECRET;
    // A dedicated issuer gets its own JWKS cache, isolated from other cases.
    process.env.SUPABASE_URL = ISSUER_ORIGIN;

    const before = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const after = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const jwk = (pair: typeof before, kid: string) => ({
      ...pair.publicKey.export({ format: 'jwk' }),
      kid,
      alg: 'ES256',
      use: 'sig',
    });
    let published = [jwk(before, 'key-2026-a')];
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(
        async () => new Response(JSON.stringify({ keys: published })),
      );
    let clock = Date.UTC(2026, 10, 12, 9, 0, 0);
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => clock);
    const sign = (
      key: unknown,
      kid: string | undefined,
      algorithm: 'ES256' | 'HS256',
    ) =>
      jwt.sign(
        { sub: 'user-0428', role: 'authenticated', session_id: 'sess-0428' },
        key as string,
        {
          algorithm,
          ...(kid ? { keyid: kid } : {}),
          audience: 'authenticated',
          issuer,
          expiresIn: 300,
        },
      );

    try {
      expect(jwksValidationMode()).toBe('enforce');
      // Enforce mode holds no shared secret, even when one is configured.
      expect(admittedLegacyHs256Secret(INVENTED_SECRET)).toBeUndefined();
      const enforced = new SupabaseStrategy(
        mockPrisma as unknown as PrismaService,
      );

      // An HS256 token minted with the invented secret is refused, and the
      // refusal never echoes the secret.
      const forged = sign(INVENTED_SECRET, undefined, 'HS256');
      const refusal = await enforced
        .validateProviderAccessToken(forged)
        .catch((e: Error) => e);
      expect(refusal).toBeInstanceOf(Error);
      expect(String((refusal as Error).message)).not.toContain(INVENTED_SECRET);
      expect(JSON.stringify(refusal)).not.toContain(INVENTED_SECRET);

      // A token signed by the provider's current signing key validates
      // through the published JWKS.
      await expect(
        enforced.validateProviderAccessToken(
          sign(before.privateKey, 'key-2026-a', 'ES256'),
        ),
      ).resolves.toMatchObject({ sub: 'user-0428', tenant_id: 'tenant-1' });
      expect(fetchMock).toHaveBeenCalledWith(
        `${issuer}/.well-known/jwks.json`,
        expect.objectContaining({ redirect: 'error' }),
      );

      // Provider rotation: the old key is withdrawn, a new kid is published.
      published = [jwk(after, 'key-2026-b')];
      clock += JWKS_REFRESH_INTERVAL_MS + 1_000;
      await expect(
        enforced.validateProviderAccessToken(
          sign(after.privateKey, 'key-2026-b', 'ES256'),
        ),
      ).resolves.toMatchObject({ sub: 'user-0428' });
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // The withdrawn key no longer validates once the provider retired it.
      await expect(
        enforced.validateProviderAccessToken(
          sign(before.privateKey, 'key-2026-a', 'ES256'),
        ),
      ).rejects.toThrow();
    } finally {
      fetchMock.mockRestore();
      nowSpy.mockRestore();
      if (saved.mode === undefined) delete process.env.AUTH_JWKS_VALIDATION;
      else process.env.AUTH_JWKS_VALIDATION = saved.mode;
      if (saved.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = saved.secret;
      if (saved.url === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = saved.url;
    }
  });
  /**
   * Feature 82 D3 anchor (FR-012..FR-014, US-82.6). A provider-signed token
   * may still CARRY a local-factor amr entry, a device-risk flag or store /
   * channel metadata (custom access-token hook, client-writable
   * user_metadata). None of it may reach req.user as a factor, role,
   * elevation or permission.
   */
  describe('BPB-SECURITY-PRINCIPAL-THREAT domain', () => {
    it('BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        status: 'active',
      });
      const passwordAmr = { method: 'password', timestamp: 1_786_729_200 };
      const result = await strategy.validate({
        sub: 'native-user',
        email: 'native@example.com',
        role: 'authenticated',
        iat: 1_786_729_200,
        aal: 'aal2',
        amr: [
          passwordAmr,
          { method: 'biometric', timestamp: 1_786_729_201 },
          { method: 'device', timestamp: 1_786_729_201 },
          'face_id',
        ],
        app_metadata: {
          provider: 'email',
          roles: ['platform_admin'],
          device_risk: 'low',
          mfa: true,
          elevated: true,
          store: 'play',
          channel: 'production',
        },
        user_metadata: {
          name: 'Native',
          biometric: 'SUCCESS',
          rooted: false,
          certificate_chain_valid: true,
          role: 'owner',
        },
      });

      // Only the provider-verified password factor survives.
      expect(result.amr).toEqual([passwordAmr]);
      // Provider keys only: no role, MFA, elevation, risk or store claim.
      expect(result.appMetadata).toEqual({ provider: 'email' });
      // Profile data stays; every native/authority signal is removed.
      expect(result.userMetadata).toEqual({ name: 'Native' });
      // Authority still comes only from the server: role is the provider
      // session role and tenant from the profiles row.
      expect(result.role).toBe('authenticated');
      expect(result.tenant_id).toBe('tenant-1');
      expect(result).not.toHaveProperty('aal');
      expect(result).not.toHaveProperty('mfa');
    });

    it('BP-NATIVE-SECURITY-AC-001 a token with ONLY a local factor carries no amr factor at all', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        status: 'active',
      });
      const result = await strategy.validate({
        sub: 'native-user',
        email: 'native@example.com',
        role: 'authenticated',
        amr: [{ method: 'biometric', timestamp: 1 }],
      });
      expect(result.amr).toEqual([]);
    });
  });
});
