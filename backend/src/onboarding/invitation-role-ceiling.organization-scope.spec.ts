import { ForbiddenException } from '@nestjs/common';
import {
  assertInviterCanGrantInOrganization,
  resolveInviterRolesForOrganization,
} from './invitation-role-ceiling';
import { INVITATION_REVOKE_AUTHORIZING_ROLES } from './inviter-authorizing-roles';

/**
 * INV-TENANCY-002 — the platform's shared grant/revoke ceiling resolved the
 * inviter's roles as bare STRINGS across the whole tenant, so no consumer could
 * recover the school the authority came from: a school-A admin's row answered
 * "you may grant admin" for a grant that landed in school B.
 */
// SEC-F8-REV: a REAL route set (POST /invitations/:id/revoke and /reissue:
// ADMIN, PRINCIPAL, OWNER, PLATFORM_ADMIN), not an invented one — no production
// route lets a TEACHER row donate grant authority. The SEC-F5 cases below
// narrow it further.
const AUTHORIZING = INVITATION_REVOKE_AUTHORIZING_ROLES;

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
      { role: 'principal', organization_id: 'school-b' },
    ]);

    await expect(
      resolveInviterRolesForOrganization(
        prisma,
        't1',
        'u1',
        'school-b',
        AUTHORIZING,
      ),
    ).resolves.toEqual(['principal']);
    await expect(
      resolveInviterRolesForOrganization(
        prisma,
        't1',
        'u1',
        'school-a',
        AUTHORIZING,
      ),
    ).resolves.toEqual(['admin']);
  });

  it('keeps tenant-wide rows effective in every school', async () => {
    const prisma = prismaWith([{ role: 'owner', organization_id: null }]);

    await expect(
      resolveInviterRolesForOrganization(
        prisma,
        't1',
        'u1',
        'school-b',
        AUTHORIZING,
      ),
    ).resolves.toEqual(['owner']);
  });

  it('refuses outright when the inviter holds nothing in that school', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      resolveInviterRolesForOrganization(
        prisma,
        't1',
        'u1',
        'school-b',
        AUTHORIZING,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a school-scoped inviter granting a TENANT-WIDE role row', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: 'school-a' }]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', null, AUTHORIZING),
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
        AUTHORIZING,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'admin',
        'school-a',
        AUTHORIZING,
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
        AUTHORIZING,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('SEC-F5 a non-authorizing PARENT@B row cannot donate school B to an ADMIN@A actor', async () => {
    const prisma = prismaWith([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'parent', organization_id: 'school-b' },
    ]);

    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'parent',
        'school-b',
        ['admin', 'principal'],
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertInviterCanGrantInOrganization(
        prisma,
        't1',
        'u1',
        'parent',
        'school-a',
        ['admin', 'principal'],
      ),
    ).resolves.toBeUndefined();
  });

  it('SEC-F5 a staff row in school B donates no ceiling either', async () => {
    const prisma = prismaWith([
      { role: 'principal', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    await expect(
      resolveInviterRolesForOrganization(prisma, 't1', 'u1', 'school-b', [
        'admin',
        'principal',
      ]),
    ).rejects.toThrow(ForbiddenException);
  });
});
