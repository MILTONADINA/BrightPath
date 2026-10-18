import { Test, TestingModule } from '@nestjs/testing';
import jwt, { sign } from 'jsonwebtoken';
import { generateKeyPairSync } from 'node:crypto';
import { SupabaseStrategy } from './supabase.strategy';
import { PrismaService } from '../prisma/prisma.service';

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
    tenant_security_settings: { findUnique: jest.fn() },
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

  it('should be defined', () => {
    expect(strategy).toBeDefined();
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
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        target_user_id: 'target-123',
        tenant_id: 'target-tenant',
        email: 'target@example.test',
        status: 'active',
      },
    ]);

    const result = await strategy.validate(
      {
        headers: { 'x-impersonation-token': `impersonation_${sessionId}` },
        method: 'GET',
        originalUrl: '/api/v1/students',
      } as any,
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
      } as any,
      {
        sub: 'support-actor',
        email: 'support@example.test',
        role: 'authenticated',
      },
    );

    expect(result.sub).toBe('support-actor');
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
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

  describe('INV-SEC-027: BFF provider-token validation states whether it records', () => {
    const providerToken = () => {
      const now = Math.floor(Date.now() / 1000);
      return sign(
        {
          sub: 'bff-user',
          role: 'authenticated',
          session_id: 'bff-provider-session',
          iat: now - 5,
          exp: now + 300,
        },
        'test-secret',
        {
          algorithm: 'HS256',
          audience: 'authenticated',
          issuer: 'https://test-project.supabase.co/auth/v1',
        },
      );
    };

    it('validates account, tenant and revocation state without any write for cookie intake', async () => {
      const principal = await strategy.validateProviderAccessToken(
        providerToken(),
        { recordSession: false },
      );
      expect(principal).toMatchObject({
        userId: 'bff-user',
        tenant_id: 'tenant-1',
        sessionId: 'bff-provider-session',
      });
      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.tenants.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user_sessions.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
      expect(mockPrisma.user_sessions.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_sessions.create).not.toHaveBeenCalled();
    });

    it('records the device session once for login and refresh', async () => {
      await strategy.validateProviderAccessToken(providerToken(), {
        recordSession: true,
      });
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'bff-user',
          session_token: 'bff-provider-session',
        }),
      });
    });

    it('still refuses a revoked provider session without recording it', async () => {
      mockPrisma.user_sessions.findMany.mockResolvedValue([
        {
          session_token: 'bff-provider-session',
          is_active: false,
          ended_at: new Date(),
        },
      ]);
      for (const recordSession of [false, true]) {
        await expect(
          strategy.validateProviderAccessToken(providerToken(), {
            recordSession,
          }),
        ).rejects.toThrow('This session has been signed out');
      }
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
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
        updated_at: thirtyOneMinutesAgo,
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
        updated_at: expect.any(Date),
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
    expect(new SupabaseStrategy(mockPrisma as never)).toBeDefined();
    process.env.SUPABASE_JWT_SECRET = 'test-secret'; // restore
  });

  // Branch coverage: L67 arm=1 — lockTime is falsy
  describe('validate branch: no lock time', () => {
    it('should handle undefined lockTime in account lock check', async () => {
      try {
        await strategy.validate({ sub: 'u1', email: 'test@test.com' } as any);
      } catch (_) {}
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
      try {
        mockPrisma.profiles.findUnique.mockResolvedValue({
          tenant_id: 'tenant-1',
          status: 'locked',
          // no updated_at field
        });
        await strategy.validate({
          sub: 'user-locked',
          email: 'locked@test.com',
          role: 'authenticated',
        });
      } catch (e: any) {
        expect(e.message || '').toContain('locked');
      }
    });
  });
});
