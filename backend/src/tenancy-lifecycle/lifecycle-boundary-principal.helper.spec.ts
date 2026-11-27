import { UnauthorizedException } from '@nestjs/common';
import {
  resolveBoundaryPrincipal,
  markInitiatedEffectIndeterminate,
} from './lifecycle-boundary.helper';
import * as resolver from '../common/guards/subscription-tenant-resolver';
import * as imp from '../auth/impersonation-context.helper';
import { Prisma } from '@prisma/client';

jest.mock('../common/guards/subscription-tenant-resolver', () => ({
  ...jest.requireActual('../common/guards/subscription-tenant-resolver'),
  resolveAuthenticatedPrincipal: jest.fn(),
}));
jest.mock('../auth/impersonation-context.helper', () => ({
  ...jest.requireActual('../auth/impersonation-context.helper'),
  impersonationTokenFromRequest: jest.fn(),
  shouldApplyImpersonation: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const live = { status: 'active', is_active: true };

function db(over: Record<string, unknown> = {}) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue(live) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    ...over,
  };
}

const verifiedAs = (userId: string) =>
  (resolver.resolveAuthenticatedPrincipal as jest.Mock).mockResolvedValue({
    status: 'verified',
    userId,
  });

describe('resolveBoundaryPrincipal', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (imp.impersonationTokenFromRequest as jest.Mock).mockReturnValue(undefined);
    (imp.shouldApplyImpersonation as jest.Mock).mockReturnValue(true);
  });

  it('uses the attached user and the tenant lifecycle carried on it without a database read', async () => {
    const d = db();
    const out = await resolveBoundaryPrincipal(d as never, {
      user: {
        sub: 'u1',
        tenant_id: TENANT,
        tenant_lifecycle: 'restricted' as never,
      },
    });
    expect(out).toEqual({
      userId: 'u1',
      tenantId: TENANT,
      lifecycle: 'restricted',
    });
    expect(d.tenants.findUnique).not.toHaveBeenCalled();
    expect(resolver.resolveAuthenticatedPrincipal).not.toHaveBeenCalled();
  });

  it('resolves the lifecycle from the tenant row for an attached user, and tolerates a tenantless principal', async () => {
    const d = db();
    await expect(
      resolveBoundaryPrincipal(d as never, {
        user: { userId: 'u1', tenant_id: TENANT },
      }),
    ).resolves.toEqual({
      userId: 'u1',
      tenantId: TENANT,
      lifecycle: 'active',
    });
    expect(d.tenants.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: TENANT } }),
    );
    await expect(
      resolveBoundaryPrincipal(db() as never, { user: { sub: 'admin' } }),
    ).resolves.toEqual({
      userId: 'admin',
      tenantId: null,
      lifecycle: undefined,
    });
  });

  it('memoizes on the request so two guards share one resolution', async () => {
    const d = db();
    const request = { user: { sub: 'u1', tenant_id: TENANT } };
    const a = resolveBoundaryPrincipal(d as never, request);
    const b = resolveBoundaryPrincipal(d as never, request);
    expect(a).toBe(b);
    await a;
    expect(d.tenants.findUnique).toHaveBeenCalledTimes(1);
  });

  it('returns null with no bearer and 401 when the bearer cannot be verified', async () => {
    (resolver.resolveAuthenticatedPrincipal as jest.Mock).mockResolvedValue({
      status: 'absent',
    });
    await expect(
      resolveBoundaryPrincipal(db() as never, {}),
    ).resolves.toBeNull();
    (resolver.resolveAuthenticatedPrincipal as jest.Mock).mockResolvedValue({
      status: 'unverifiable',
    });
    await expect(
      resolveBoundaryPrincipal(db() as never, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('reads the tenant from the verified principal profile', async () => {
    verifiedAs('u9');
    const d = db();
    await expect(resolveBoundaryPrincipal(d as never, {})).resolves.toEqual({
      userId: 'u9',
      tenantId: TENANT,
      lifecycle: 'active',
    });
    expect(d.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'u9' },
      select: { tenant_id: true },
    });
  });

  it('treats a missing profile as a tenantless principal', async () => {
    verifiedAs('u9');
    const d = db({
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    await expect(resolveBoundaryPrincipal(d as never, {})).resolves.toEqual({
      userId: 'u9',
      tenantId: null,
      lifecycle: undefined,
    });
  });

  it('fails closed with 401 when the profile read fails or the tenant is not live', async () => {
    verifiedAs('u9');
    const broken = db({
      profiles: { findUnique: jest.fn().mockRejectedValue(new Error('db')) },
    });
    await expect(resolveBoundaryPrincipal(broken as never, {})).rejects.toThrow(
      /Unable to verify account/,
    );
    const gone = db({
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      resolveBoundaryPrincipal(gone as never, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('impersonation', () => {
    beforeEach(() => {
      verifiedAs('admin-1');
      (imp.impersonationTokenFromRequest as jest.Mock).mockReturnValue(
        `impersonation_${SESSION}`,
      );
    });

    it("takes the effective identity of this actor's active session, read-only", async () => {
      const d = db({
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ target_user_id: 'target', tenant_id: TENANT }]),
      });
      await expect(resolveBoundaryPrincipal(d as never, {})).resolves.toEqual({
        userId: 'target',
        tenantId: TENANT,
        lifecycle: 'active',
      });
      expect(d.$queryRaw.mock.calls[0].slice(1)).toEqual([SESSION, 'admin-1']);
      expect(d.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('refuses an inactive session, a malformed token or a foreign session with 401, never falling back to the admin', async () => {
      await expect(resolveBoundaryPrincipal(db() as never, {})).rejects.toThrow(
        /inactive|unavailable/,
      );
      (imp.impersonationTokenFromRequest as jest.Mock).mockReturnValue(
        'impersonation_not-a-uuid',
      );
      await expect(resolveBoundaryPrincipal(db() as never, {})).rejects.toThrow(
        /Invalid impersonation token/,
      );
    });

    it('ignores the impersonation token on routes where it does not apply', async () => {
      (imp.shouldApplyImpersonation as jest.Mock).mockReturnValue(false);
      const d = db();
      await expect(
        resolveBoundaryPrincipal(d as never, {}),
      ).resolves.toMatchObject({ userId: 'admin-1' });
      expect(d.$queryRaw).not.toHaveBeenCalled();
    });
  });
});

describe('markInitiatedEffectIndeterminate', () => {
  const m = {
    tenantId: TENANT,
    boundary: 'restriction' as const,
    boundaryId: 'b1',
    effectRef: 'ef',
    effectClass: 'payment',
  };
  const uniq = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });

  it('returns the first marker for the same tenant and effect ref', async () => {
    const tx = {
      lifecycle_indeterminate_effects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'm1' }),
        create: jest.fn(),
      },
    };
    await expect(
      markInitiatedEffectIndeterminate(tx as never, m),
    ).resolves.toMatchObject({ markerId: 'm1' });
    expect(
      tx.lifecycle_indeterminate_effects.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, effect_ref: 'ef' });
    expect(tx.lifecycle_indeterminate_effects.create).not.toHaveBeenCalled();
  });

  it('resolves a lost unique race to the winner, and rethrows other failures', async () => {
    const tx = {
      lifecycle_indeterminate_effects: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(uniq()),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'twin' }),
      },
    };
    await expect(
      markInitiatedEffectIndeterminate(tx as never, m),
    ).resolves.toMatchObject({ markerId: 'twin' });
    expect(
      tx.lifecycle_indeterminate_effects.findFirstOrThrow.mock.calls[0][0]
        .where,
    ).toEqual({
      tenant_id: TENANT,
      effect_ref: 'ef',
    });
    tx.lifecycle_indeterminate_effects.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(
      markInitiatedEffectIndeterminate(tx as never, m),
    ).rejects.toThrow('boom');
  });
});
