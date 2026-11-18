import { ForbiddenException } from '@nestjs/common';
import { createRoleContextInActorScope } from './role-context-scope.helper';
import {
  PRINCIPAL_INVITE_AUTHORIZING_ROLES,
  ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
  STAFF_CREATE_AUTHORIZING_ROLES,
} from '../onboarding/inviter-authorizing-roles';
import { resolveAuthorizedStaffProvisioning } from '../staff/staff-provisioning-context.helper';
import { assertCareerStudentReadable } from '../institution/services/secondary-career-scope.helper';

/**
 * SEC-F5-REV / SEC-F8-REV (INV-TENANCY-002, ADR-006): independent review of
 * the first school-scope pass. Scope and ceiling are taken only from the rows
 * whose own role admits the route (its exact @Roles), and route role names
 * match implied rows (class_teacher is-a teacher).
 */
type Row = { role: string; organization_id: string | null };

function prismaFor(rows: Row[]) {
  return {
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ id: 'target' }),
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: 't1',
        organization_id: 'school-a',
        school_id: null,
      }),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue(rows),
      create: jest.fn(async ({ data }: any) => ({ id: 'rc-new', ...data })),
    },
    organizations: {
      findFirst: jest.fn(async ({ where }: any) => ({ id: where.id })),
    },
    students: {
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'stu-b' && !where.profile_id
          ? { id: 'stu-b', organization_id: 'school-b' }
          : null,
      ),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
  } as any;
}

describe('SEC-F5-REV-2 role-context create takes scope and ceiling from ADMIN rows only', () => {
  it('SEC-F5-REV-2 ADMIN@A plus a NULL-org TEACHER row files the grant in school A, never tenant-wide', async () => {
    const prisma = prismaFor([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: null },
    ]);
    await createRoleContextInActorScope(prisma, 't1', 'actor', {
      user_id: 'target',
      role: 'teacher',
    });
    expect(prisma.user_roles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ organization_id: 'school-a' }),
      }),
    );
  });

  it('SEC-F5-REV-2 a caller with no ADMIN row is refused before any write', async () => {
    const prisma = prismaFor([{ role: 'teacher', organization_id: null }]);
    await expect(
      createRoleContextInActorScope(prisma, 't1', 'actor', {
        user_id: 'target',
        role: 'teacher',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.create).not.toHaveBeenCalled();
  });
});

describe('SEC-F5-REV-3 authorizing role sets are exactly each route @Roles', () => {
  it('SEC-F5-REV-3 the named sets match the routes', () => {
    expect([...ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES]).toEqual(['admin']);
    expect([...STAFF_CREATE_AUTHORIZING_ROLES]).toEqual(['admin']);
    expect([...PRINCIPAL_INVITE_AUTHORIZING_ROLES]).toEqual(['owner']);
  });

  it('SEC-F5-REV-3 on POST /staff a NULL-org OWNER row does not donate school B to ADMIN@A', async () => {
    const prisma = prismaFor([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'owner', organization_id: null },
    ]);
    await expect(
      resolveAuthorizedStaffProvisioning(prisma, {
        creatorId: 'actor',
        tenantId: 't1',
        dto: { organizationId: 'school-b', role: 'teacher' },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('SEC-F5-REV-3 on invite-principal an ADMIN row does not authorize the OWNER route', async () => {
    const prisma = prismaFor([{ role: 'admin', organization_id: null }]);
    await expect(
      resolveAuthorizedStaffProvisioning(prisma, {
        creatorId: 'actor',
        tenantId: 't1',
        dto: { organizationId: 'school-a', role: 'principal' },
        authorizingRoles: PRINCIPAL_INVITE_AUTHORIZING_ROLES,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('SEC-F5-REV-3 an OWNER still invites a principal on the OWNER route', async () => {
    const prisma = prismaFor([{ role: 'owner', organization_id: null }]);
    await expect(
      resolveAuthorizedStaffProvisioning(prisma, {
        creatorId: 'actor',
        tenantId: 't1',
        dto: { organizationId: 'school-a', role: 'principal' },
        authorizingRoles: PRINCIPAL_INVITE_AUTHORIZING_ROLES,
      }),
    ).resolves.toEqual({ tenantId: 't1', organizationId: 'school-a' });
  });
});

describe('SEC-F8-REV-4 route role names match implied rows', () => {
  it('SEC-F8-REV-4 a CLASS_TEACHER@B row admitted as teacher reads its own learner', async () => {
    const prisma = prismaFor([
      { role: 'class_teacher', organization_id: 'school-b' },
    ]);
    await expect(
      assertCareerStudentReadable(prisma, 't1', 'actor', 'stu-b', ['teacher']),
    ).resolves.toBeUndefined();
  });

  it('SEC-F8-REV-4 a CLASS_TEACHER@A row still cannot reach a school-B learner', async () => {
    const prisma = prismaFor([
      { role: 'class_teacher', organization_id: 'school-a' },
    ]);
    await expect(
      assertCareerStudentReadable(prisma, 't1', 'actor', 'stu-b', ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
