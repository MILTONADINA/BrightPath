import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationConfigService } from './organization-config.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * INV-TENANCY-013 — GET /organization/schools-with-counts is a list plus an
 * aggregate over school-owned rows. It is a school-administration read, never
 * open to every authenticated role, and a principal whose authority is one
 * school sees only that school and that school's head-counts. The prisma
 * double evaluates the organization predicate as PostgreSQL would.
 */

const SCHOOLS = [
  { id: 'school-a', name: 'Alpha', is_active: true, organization_id: 'org-a' },
  { id: 'school-b', name: 'Beta', is_active: true, organization_id: 'org-b' },
];
const STUDENTS = [
  { organization_id: 'org-a', _count: { id: 120 } },
  { organization_id: 'org-b', _count: { id: 340 } },
];
const STAFF = [
  { organization_id: 'org-a', _count: { id: 12 } },
  { organization_id: 'org-b', _count: { id: 31 } },
];

type Where = { organization_id?: { in?: string[] } };
const admits = (where: Where, organizationId: string) =>
  where.organization_id?.in === undefined ||
  where.organization_id.in.includes(organizationId);

function prismaDouble() {
  return {
    profiles: { findUnique: jest.fn() },
    schools: {
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          SCHOOLS.filter((s) => admits(where, s.organization_id)),
        ),
      ),
    },
    students: {
      groupBy: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          STUDENTS.filter((s) => admits(where, s.organization_id)),
        ),
      ),
    },
    staff: {
      groupBy: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(STAFF.filter((s) => admits(where, s.organization_id))),
      ),
    },
  };
}

const SCHOOL_A_PRINCIPAL: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['org-a'],
};

describe('INV-TENANCY-013: schools-with-counts is school-scoped school administration', () => {
  const handler = OrganizationConfigController.prototype.getSchoolsWithCounts;

  it('is not open to every authenticated role', () => {
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBeUndefined();
    const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
    expect(roles.length).toBeGreaterThan(0);
    for (const learnerOrStaff of [
      UserRole.PARENT,
      UserRole.STUDENT,
      UserRole.TEACHER,
      UserRole.LIBRARIAN,
      UserRole.BURSAR,
    ]) {
      expect(roles).not.toContain(learnerOrStaff);
    }
  });

  it('a school-A principal sees only school A and school A head-counts', async () => {
    const service = new OrganizationConfigService(prismaDouble() as never);
    const rows = await service.getSchoolsWithCounts(
      'principal-a',
      'tenant-1',
      SCHOOL_A_PRINCIPAL,
    );
    expect(rows).toEqual([
      {
        id: 'school-a',
        name: 'Alpha',
        status: 'active',
        student_count: 120,
        staff_count: 12,
      },
    ]);
  });

  it('every query carries the tenant and the school predicate', async () => {
    const prisma = prismaDouble();
    const service = new OrganizationConfigService(prisma as never);
    await service.getSchoolsWithCounts(
      'principal-a',
      'tenant-1',
      SCHOOL_A_PRINCIPAL,
    );
    for (const call of [
      prisma.schools.findMany.mock.calls[0][0],
      prisma.students.groupBy.mock.calls[0][0],
      prisma.staff.groupBy.mock.calls[0][0],
    ]) {
      expect(call.where).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-a'] },
      });
    }
  });

  it('a missing scope lists and counts nothing', async () => {
    const service = new OrganizationConfigService(prismaDouble() as never);
    await expect(
      service.getSchoolsWithCounts('principal-a', 'tenant-1'),
    ).resolves.toEqual([]);
  });

  it('a tenant-wide owner still sees every school of the tenant', async () => {
    const service = new OrganizationConfigService(prismaDouble() as never);
    const rows = await service.getSchoolsWithCounts('owner', 'tenant-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(rows.map((row) => row.id)).toEqual(['school-a', 'school-b']);
  });
});
