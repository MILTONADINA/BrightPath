import { ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveInitializationScope,
  TENANT_OWNING_ROLES,
} from './organization-init-authz.guard';

type RoleRow = { tenant_id: string | null; role?: string } | null;

/**
 * Builds a prisma double whose user_roles.findFirst answers the two DISTINCT
 * queries the guard makes:
 *  1. tenant-owning roles only (`where.role.in`)
 *  2. any tenant-scoped membership (`where.tenant_id = { not: null }`)
 */
function makePrisma(
  owning: RoleRow,
  membership: RoleRow,
  // profiles.tenant_id is the THIRD authorization input: a profile can be bound
  // to a tenant with every user_roles row already deleted (staff offboarding
  // does exactly that), so user_roles alone cannot prove non-membership.
  // Default null = genuine first-time signup.
  profileTenantId: string | null = null,
) {
  const findFirst = jest.fn(
    (args: { where: { role?: { in: string[] } } }): Promise<RoleRow> =>
      Promise.resolve(args.where.role ? owning : membership),
  );
  const findUnique = jest
    .fn()
    .mockResolvedValue({ tenant_id: profileTenantId });
  return {
    prisma: {
      user_roles: { findFirst },
      profiles: { findUnique },
      access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
    } as unknown as PrismaService,
    findFirst,
    findUnique,
  };
}

describe('resolveInitializationScope (fail-closed /organization/initialize)', () => {
  let logger: Logger;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    logger = new Logger('test');
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('allows a genuine first-time signup: no tenant, no roles', async () => {
    const { prisma } = makePrisma(null, null);

    await expect(
      resolveInitializationScope(prisma, 'new-user', logger),
    ).resolves.toEqual({ resumeTenantId: null });
    expect(warn).not.toHaveBeenCalled();
  });

  // The offboarded-staff hole: staff-offboarding.helper.ts deletes the
  // tenant-scoped user_roles rows but leaves profiles.tenant_id set. Checking
  // only user_roles reads that account as "brand-new user, no roles" and lets a
  // just-fired teacher mint a fresh tenant and self-grant school_admin in it.
  it('DENIES a profile still bound to a tenant even when every role row is gone', async () => {
    const { prisma } = makePrisma(null, null, 'tenant-old');

    await expect(
      resolveInitializationScope(prisma, 'offboarded-user', logger),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('profile is already bound to tenant=tenant-old'),
    );
  });

  it('consults profiles only after the role checks (cheapest deny first)', async () => {
    const { prisma, findUnique } = makePrisma(
      { tenant_id: 'tenant-own', role: 'owner' },
      null,
      'tenant-own',
    );

    await expect(
      resolveInitializationScope(prisma, 'owner-user', logger),
    ).resolves.toEqual({ resumeTenantId: 'tenant-own' });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it.each(TENANT_OWNING_ROLES)(
    'resumes the caller tenant when it already holds the tenant-owning role %s',
    async (role) => {
      const { prisma } = makePrisma({ tenant_id: 'tenant-own', role }, null);

      await expect(
        resolveInitializationScope(prisma, 'founder', logger),
      ).resolves.toEqual({ resumeTenantId: 'tenant-own' });
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each(['school_admin', 'admin', 'org_admin'])(
    'DENIES existing %s membership instead of letting request setupType grant owner',
    async (role) => {
      const { prisma } = makePrisma(null, {
        tenant_id: 'tenant-school-a',
        role,
      });

      await expect(
        resolveInitializationScope(prisma, 'school-admin-user', logger),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`as role=${role}`),
      );
    },
  );

  it('DENIES a member of an existing tenant that holds no tenant-owning role', async () => {
    const { prisma } = makePrisma(null, {
      tenant_id: 'tenant-victim',
      role: 'student',
    });

    await expect(
      resolveInitializationScope(prisma, 'student-1', logger),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('makes the denial observable (logged with user, tenant and role)', async () => {
    const { prisma } = makePrisma(null, {
      tenant_id: 'tenant-victim',
      role: 'nurse',
    });

    await expect(
      resolveInitializationScope(prisma, 'nurse-9', logger),
    ).rejects.toThrow(ForbiddenException);

    expect(warn).toHaveBeenCalledTimes(1);
    const message = warn.mock.calls[0][0] as string;
    expect(message).toContain('nurse-9');
    expect(message).toContain('tenant-victim');
    expect(message).toContain('nurse');
  });

  it('does not deny on a role row that carries no tenant (unbound leftover)', async () => {
    const { prisma } = makePrisma(null, { tenant_id: null, role: 'teacher' });

    await expect(
      resolveInitializationScope(prisma, 'user-x', logger),
    ).resolves.toEqual({ resumeTenantId: null });
  });

  it('ignores a tenant-owning role row that has no tenant_id and falls through', async () => {
    const { prisma } = makePrisma({ tenant_id: null, role: 'admin' }, null);

    await expect(
      resolveInitializationScope(prisma, 'user-y', logger),
    ).resolves.toEqual({ resumeTenantId: null });
  });

  it('scopes both lookups to the calling user only', async () => {
    const { prisma, findFirst } = makePrisma(null, null);

    await resolveInitializationScope(prisma, 'user-z', logger);

    expect(findFirst).toHaveBeenCalledTimes(2);
    for (const call of findFirst.mock.calls) {
      expect((call[0] as { where: { user_id: string } }).where.user_id).toBe(
        'user-z',
      );
    }
  });
});
