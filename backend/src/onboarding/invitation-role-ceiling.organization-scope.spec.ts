import { ForbiddenException } from '@nestjs/common';
import {
  assertInviterCanGrantInOrganization,
  resolveInviterRolesForOrganization,
} from './invitation-role-ceiling';

/**
 * INV-TENANCY-002 — the platform's shared grant/revoke ceiling resolved the
 * inviter's roles as bare STRINGS across the whole tenant, so no consumer could
 * recover the school the authority came from: a school-A admin's row answered
 * "you may grant admin" for a grant that landed in school B.
 */
describe('invitation role ceiling — organization scope', () => {
  const prismaWith = (
    rows: { role: string; organization_id?: string | null }[],
  ) =>
    ({
      user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    }) as never;

  it('drops the roles that belong to another school', async () => {
    const prisma = prismaWith([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', 'school-b'),
    ).resolves.toEqual(['teacher']);
    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', 'school-a'),
    ).resolves.toEqual(['admin']);
  });

  it('keeps tenant-wide rows effective in every school', async () => {
    const prisma = prismaWith([{ role: 'owner', organization_id: null }]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', 'school-b'),
    ).resolves.toEqual(['owner']);
  });

  it('refuses outright when the inviter holds nothing in that school', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', 'school-b'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a school-scoped inviter granting a TENANT-WIDE role row', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', null),
    ).rejects.toThrow(ForbiddenException);
  });

  it('a school-A admin cannot mint a school-B admin', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'admin',
        'school-b',
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'admin',
        'school-a',
      ),
    ).resolves.toBeUndefined();
  });

  it('still applies the hierarchy ceiling inside the right school', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'owner',
        'school-a',
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
