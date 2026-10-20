import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertErasureSubjectInTenant } from './gdpr-erasure-subject.guard';

/**
 * POST /gdpr/data-erasure takes the subject's id from the request body and is
 * gated only on the CALLER's role. Nothing tied the subject to the caller's
 * tenant, and Prisma bypasses RLS, so an admin of any tenant could erase an
 * account belonging to nobody they administer.
 *
 * The worst case is a user with NO user_roles rows anywhere — a fresh signup or
 * an account mid-onboarding. eraseIdentityAccess counts the roles remaining
 * after deleting the caller tenant's, finds zero, and takes the GLOBAL branch:
 * profile anonymized to ERASED_*, status disabled, every auth session
 * destroyed. Permanent, and available to any tenant admin.
 */
describe('assertErasureSubjectInTenant', () => {
  const USER = 'user-1';
  const TENANT = 'tenant-1';

  const prismaWith = (role: unknown, profile: unknown) =>
    ({
      user_roles: { findFirst: jest.fn().mockResolvedValue(role) },
      profiles: { findFirst: jest.fn().mockResolvedValue(profile) },
    }) as unknown as PrismaService;

  it('admits a subject holding a role in the caller tenant', async () => {
    const prisma = prismaWith({ id: 'role-1' }, null);
    await expect(
      assertErasureSubjectInTenant(prisma, USER, TENANT),
    ).resolves.toBeUndefined();
    // Role match short-circuits; no need to consult profiles.
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('admits a subject provisioned into the tenant before any role grant', async () => {
    // This is the case the global branch would otherwise have eaten.
    const prisma = prismaWith(null, { id: USER });
    await expect(
      assertErasureSubjectInTenant(prisma, USER, TENANT),
    ).resolves.toBeUndefined();
  });

  it('REGRESSION: refuses a subject with no role and no profile in this tenant', async () => {
    const prisma = prismaWith(null, null);
    await expect(
      assertErasureSubjectInTenant(prisma, USER, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('scopes BOTH lookups by tenant — an unscoped check would admit anyone', async () => {
    const prisma = prismaWith(null, { id: USER });
    await assertErasureSubjectInTenant(prisma, USER, TENANT);

    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: { user_id: USER, tenant_id: TENANT },
      select: { id: true },
    });
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: USER, tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('refuses when the caller has no tenant at all, without querying', async () => {
    // The controller refuses a missing tenant; the guard still defends in depth: an empty tenant
    // must not match rows whose tenant_id happens to be null.
    const prisma = prismaWith({ id: 'role-1' }, { id: USER });
    await expect(
      assertErasureSubjectInTenant(prisma, USER, ''),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
  });

  it('refuses with 404, not 403, so user ids cannot be probed', async () => {
    const prisma = prismaWith(null, null);
    await expect(
      assertErasureSubjectInTenant(prisma, USER, TENANT),
    ).rejects.toThrow('User not found in this tenant');
  });
});
