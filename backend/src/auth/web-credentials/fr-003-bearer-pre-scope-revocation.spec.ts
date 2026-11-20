import { generateKeyPairSync } from 'node:crypto';
import { sign, type SignOptions } from 'jsonwebtoken';
import { UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { ALL_SESSIONS_REVOKED_TOKEN } from '../session-tracking.helper';
import {
  supabaseTokenSettings,
  verifySupabaseToken,
} from '../supabase-token-verification.helper';
import { SupabaseJwksCache } from '../supabase-jwks.helper';
import {
  assertBearerSessionLiveBeforeScope,
  DISABLED_PROVIDER_SESSION_LIVENESS,
  type ProviderSessionLiveness,
} from './bearer-pre-scope-revocation.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';

function prismaWith(rows: unknown[] | Error) {
  const findMany = jest.fn(async () => {
    if (rows instanceof Error) throw rows;
    return rows;
  });
  const profiles = { findUnique: jest.fn() };
  return {
    prisma: {
      user_sessions: { findMany },
      profiles,
    } as unknown as PrismaService,
    findMany,
    profiles,
  };
}

const payload = {
  sub: USER,
  session_id: SESSION,
  iat: 1_700_000_000,
  role: 'authenticated',
};

describe('FR-003 revoked provider session is denied before any business scope', () => {
  it('denies an exact terminal session row without touching profile or tenant', async () => {
    const { prisma, profiles, findMany } = prismaWith([
      { session_token: SESSION, is_active: false, ended_at: new Date() },
    ]);
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(profiles.findUnique).not.toHaveBeenCalled();
    // The pre-scope query is predicated on the user only (no tenant guess).
    const where = (
      findMany.mock.calls[0] as unknown as [{ where: Record<string, unknown> }]
    )[0].where;
    expect(where.user_id).toBe(USER);
    expect(where).not.toHaveProperty('tenant_id');
  });

  it('denies a token minted before the identity-wide logout-all cutoff', async () => {
    const { prisma } = prismaWith([
      {
        session_token: ALL_SESSIONS_REVOKED_TOKEN,
        is_active: false,
        ended_at: new Date((payload.iat + 10) * 1000),
      },
    ]);
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('denies when the provider adapter reports the provider session revoked', async () => {
    const { prisma } = prismaWith([]);
    const liveness: ProviderSessionLiveness = {
      check: jest.fn(async () => 'REVOKED' as const),
    };
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, payload, liveness),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(liveness.check).toHaveBeenCalledWith(USER, SESSION);
  });

  it('fails closed when revocation storage is unavailable', async () => {
    const { prisma } = prismaWith(new Error('connection refused 10.0.0.1'));
    const error = await assertBearerSessionLiveBeforeScope(
      prisma,
      payload,
    ).catch((e) => e);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(String((error as Error).message)).not.toContain('10.0.0.1');
  });

  it('a live, unrevoked session passes this stage (principal and resource authority still apply later)', async () => {
    const { prisma } = prismaWith([]);
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, payload),
    ).resolves.toBeUndefined();
    await expect(
      DISABLED_PROVIDER_SESSION_LIVENESS.check(USER, SESSION),
    ).resolves.toBe('UNKNOWN');
  });

  it('a token without a subject is denied', async () => {
    const { prisma } = prismaWith([]);
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, { role: 'authenticated' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('BP-BLUEPRINT-0122-001 FR-003 native Bearer validation precedes business scope', () => {
  it('BP-BLUEPRINT-0122-001 FR-003: a revoked provider session is denied before any profile or tenant read while a live one still needs later authority', async () => {
    const revoked = prismaWith([
      { session_token: SESSION, is_active: false, ended_at: new Date() },
    ]);
    await expect(
      assertBearerSessionLiveBeforeScope(revoked.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(revoked.profiles.findUnique).not.toHaveBeenCalled();

    const providerRevoked = prismaWith([]);
    const liveness: ProviderSessionLiveness = {
      check: jest.fn(async () => 'REVOKED' as const),
    };
    await expect(
      assertBearerSessionLiveBeforeScope(
        providerRevoked.prisma,
        payload,
        liveness,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(providerRevoked.profiles.findUnique).not.toHaveBeenCalled();

    const unavailable = prismaWith(new Error('db down'));
    await expect(
      assertBearerSessionLiveBeforeScope(unavailable.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const live = prismaWith([]);
    await expect(
      assertBearerSessionLiveBeforeScope(live.prisma, payload),
    ).resolves.toBeUndefined();
    // passing this stage grants nothing: no profile/tenant was resolved here.
    expect(live.profiles.findUnique).not.toHaveBeenCalled();
    await expect(
      assertBearerSessionLiveBeforeScope(live.prisma, {
        role: 'authenticated',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('BP-BLUEPRINT-0122-001 FR-003 invalid token claims are denied before business scope', () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const url = 'https://unit.supabase.co';
  const issuer = `${url}/auth/v1`;
  const jwk = {
    ...pair.publicKey.export({ format: 'jwk' }),
    kid: 'key-1',
    alg: 'ES256',
    use: 'sig',
  };
  const claims = { sub: USER, role: 'authenticated', session_id: SESSION };
  const mint = (over: SignOptions = {}, key = pair.privateKey) =>
    sign(claims, key, {
      audience: 'authenticated',
      issuer,
      expiresIn: 300,
      algorithm: 'ES256',
      keyid: 'key-1',
      ...over,
    });
  const previous = { ...process.env };
  let settings: ReturnType<typeof supabaseTokenSettings>;
  beforeEach(() => {
    process.env.SUPABASE_URL = url;
    process.env.SUPABASE_JWT_SECRET = 'unit-secret';
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ keys: [jwk] }))),
      );
    settings = {
      ...supabaseTokenSettings(),
      jwks: new SupabaseJwksCache(issuer),
    };
  });
  afterEach(() => {
    process.env = { ...previous };
    jest.restoreAllMocks();
  });

  async function resolveScopeAfterVerify(token: string) {
    const { prisma, profiles } = prismaWith([]);
    const tenants = { findUnique: jest.fn() };
    (prisma as unknown as { tenants: unknown }).tenants = tenants;
    const outcome = await verifySupabaseToken(token, settings).then(
      async (verified) => {
        await assertBearerSessionLiveBeforeScope(prisma, verified);
        return 'passed';
      },
      (e: unknown) => e,
    );
    return { outcome, profiles, tenants };
  }

  const other = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const cases: Array<[string, () => string]> = [
    ['wrong issuer', () => mint({ issuer: 'https://evil.example/auth/v1' })],
    ['wrong audience', () => mint({ audience: 'someone-else' })],
    ['bad signature', () => mint({}, other.privateKey)],
    ['expired token', () => mint({ expiresIn: -60 })],
  ];
  it.each(cases)(
    'BP-BLUEPRINT-0122-001 FR-003: %s is denied with no profile or tenant read',
    async (_name, make) => {
      const { outcome, profiles, tenants } =
        await resolveScopeAfterVerify(make());
      expect(outcome).toBeInstanceOf(UnauthorizedException);
      expect(profiles.findUnique).not.toHaveBeenCalled();
      expect(tenants.findUnique).not.toHaveBeenCalled();
    },
  );

  it('BP-BLUEPRINT-0122-001 FR-003: a correctly signed token passes verification (control)', async () => {
    const { outcome } = await resolveScopeAfterVerify(mint());
    expect(outcome).toBe('passed');
  });
});
