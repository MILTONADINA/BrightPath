import { ExecutionContext, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
  StudentSchoolScopeGuard,
  studentReadScopeWhere,
} from './school-scoped-resource.guards';

/**
 * INV-TENANCY-013. The fake evaluates the WHERE the guard actually sends, so a
 * missing predicate lets the sibling-school / cross-tenant row through.
 */
type Row = Record<string, unknown>;
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    const value = row[key];
    if (cond && typeof cond === 'object') {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('is' in c) return value != null && matches(value as Row, c.is as Row);
      return value != null && matches(value as Row, c);
    }
    return value === cond;
  });
}
const table = (rows: Row[]) => ({
  findFirst: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.find((row) => matches(row, where)) ?? null,
  ),
});

const A = 'tenant-a';
const B = 'tenant-b';
const S1 = 'school-1';
const S2 = 'school-2';

const prisma = {
  students: table([
    { id: 'stu-s1', tenant_id: A, organization_id: S1 },
    { id: 'stu-s2', tenant_id: A, organization_id: S2 },
    { id: 'stu-b', tenant_id: B, organization_id: 'school-b' },
  ]),
  class_sections: table([
    {
      id: 'sec-s1',
      tenant_id: A,
      classes: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'sec-s2',
      tenant_id: A,
      classes: { tenant_id: A, organization_id: S2 },
    },
    {
      id: 'sec-b',
      tenant_id: B,
      classes: { tenant_id: B, organization_id: 'school-b' },
    },
  ]),
  student_enrollments: table([
    {
      id: 'enr-s1',
      tenant_id: A,
      students: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'enr-s2',
      tenant_id: A,
      students: { tenant_id: A, organization_id: S2 },
    },
    // Legacy row whose own tenant disagrees with its student's tenant.
    {
      id: 'enr-mismatch',
      tenant_id: B,
      students: { tenant_id: A, organization_id: S1 },
    },
    {
      id: 'enr-b',
      tenant_id: B,
      students: { tenant_id: B, organization_id: 'school-b' },
    },
  ]),
} as unknown as PrismaService;

const school1 = { tenantWide: false, organizationIds: [S1] };
function ctx(req: Row): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}
function request(
  tenant: string,
  scope: { tenantWide: boolean; organizationIds: string[] } | undefined,
  params: Record<string, string>,
  roles: string[] = ['teacher'],
): Row {
  return {
    user: { sub: 'u1', tenant_id: tenant },
    organizationScope: scope,
    authorizedRoles: roles,
    params,
  };
}

describe('school scoped resource guards (INV-TENANCY-013)', () => {
  const cases = [
    {
      name: 'StudentSchoolScopeGuard',
      guard: new StudentSchoolScopeGuard(prisma),
      param: 'id',
      own: 'stu-s1',
      sibling: 'stu-s2',
      foreign: 'stu-b',
    },
    {
      name: 'ClassSectionSchoolScopeGuard',
      guard: new ClassSectionSchoolScopeGuard(prisma),
      param: 'classSectionId',
      own: 'sec-s1',
      sibling: 'sec-s2',
      foreign: 'sec-b',
    },
    {
      name: 'EnrollmentSchoolScopeGuard',
      guard: new EnrollmentSchoolScopeGuard(prisma),
      param: 'id',
      own: 'enr-s1',
      sibling: 'enr-s2',
      foreign: 'enr-b',
    },
  ];

  describe.each(cases)('$name', ({ guard, param, own, sibling, foreign }) => {
    it('admits a resource of the principal school', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: own }))),
      ).resolves.toBe(true);
    });

    it('404s a sibling-school resource for a school-1 principal', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: sibling }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s another tenant resource for a school-1 principal', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, { [param]: foreign }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('404s a cross-tenant principal asking for a tenant-A resource', async () => {
      const crossTenant = { tenantWide: false, organizationIds: ['school-b'] };
      await expect(
        guard.canActivate(ctx(request(B, crossTenant, { [param]: own }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('admits a tenant-wide principal inside its own tenant only', async () => {
      const wide = { tenantWide: true, organizationIds: [] };
      await expect(
        guard.canActivate(ctx(request(A, wide, { [param]: sibling }))),
      ).resolves.toBe(true);
      await expect(
        guard.canActivate(ctx(request(A, wide, { [param]: foreign }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('fails closed when the request carries no school scope', async () => {
      await expect(
        guard.canActivate(ctx(request(A, undefined, { [param]: own }))),
      ).rejects.toThrow(NotFoundException);
    });

    it('fails closed when the caller has no tenant', async () => {
      const req = request(A, school1, { [param]: own });
      req.user = { sub: 'u1' };
      await expect(guard.canActivate(ctx(req))).rejects.toThrow(
        NotFoundException,
      );
    });

    it('ignores routes that carry no id parameter', async () => {
      await expect(
        guard.canActivate(ctx(request(A, school1, {}))),
      ).resolves.toBe(true);
    });
  });

  it('EnrollmentSchoolScopeGuard proves the enrollment tenant itself', async () => {
    const guard = new EnrollmentSchoolScopeGuard(prisma);
    await expect(
      guard.canActivate(ctx(request(A, school1, { id: 'enr-mismatch' }))),
    ).rejects.toThrow(NotFoundException);
  });

  describe('learner-only callers', () => {
    it('are decided by ParentChildGuard, not by school scope', async () => {
      const guard = new StudentSchoolScopeGuard(prisma);
      const req = request(A, school1, { id: 'stu-s2' }, ['parent']);
      await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
      expect(
        studentReadScopeWhere({
          authorizedRoles: ['parent'],
          organizationScope: school1,
        }),
      ).toEqual({});
    });

    it('a mixed staff + parent session stays a staff session', async () => {
      const guard = new StudentSchoolScopeGuard(prisma);
      const req = request(A, school1, { id: 'stu-s2' }, ['parent', 'teacher']);
      await expect(guard.canActivate(ctx(req))).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
