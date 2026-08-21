import { ForbiddenException } from '@nestjs/common';
import {
  assertHodDepartmentAuthority,
  assertHodAuthorityAudited,
} from './hod-department-guard';

function pageById<Row extends { id: string }>(
  rows: Row[],
  args: {
    cursor?: { id: string };
    skip?: number;
    where: { id?: { gt?: string } };
    take: number;
  },
): Row[] {
  if (args.cursor) {
    const start = rows.findIndex((row) => row.id === args.cursor!.id);
    return rows.slice(
      start + (args.skip ?? 0),
      start + (args.skip ?? 0) + args.take,
    );
  }
  const after = args.where.id?.gt;
  const start = after ? rows.findIndex((row) => row.id === after) + 1 : 0;
  return rows.slice(start, start + args.take);
}

// R75 decision: department-bind the HOD verify/reject workflow. The guard
// derives the caller's headships (hod_assignments ∪ departments.head_of_
// department_id) and the assessment's departments (subject -> staff_subject_
// assignments -> staff_departments); unmapped subjects are allowed but audited.

describe('assertHodDepartmentAuthority', () => {
  const base = {
    userId: 'u-1',
    tenantId: 't-1',
    assessmentId: 'a-1',
  };

  function mockPrisma(over: Record<string, unknown> = {}) {
    return {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ subject_id: 'subj-1' }),
      },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: 'staff-9' }]),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-sci' }]),
      },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      ...over,
    } as never;
  }

  it('blanket roles (admin) bypass without touching the DB', async () => {
    const prisma = mockPrisma();
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['admin'],
    });
    expect((prisma as any).hod_assignments.findMany).not.toHaveBeenCalled();
  });

  it('non-HOD roles are a no-op (RolesGuard already gates the route)', async () => {
    const prisma = mockPrisma();
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['exam_officer'],
    });
    expect((prisma as any).hod_assignments.findMany).not.toHaveBeenCalled();
  });

  it('an HOD with NO active headship anywhere is refused (phantom JWT role)', async () => {
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows when the subject maps into the caller's department", async () => {
    const prisma = mockPrisma();
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
    // The headship query is tenant-scoped + active-window (start<=today, end
    // null-or->=today) — the @db.Date range must use the tenant-local day.
    const where = (prisma as any).hod_assignments.findMany.mock.calls[0][0]
      .where;
    expect(where.tenant_id).toBe('t-1');
    expect(where.user_id).toBe('u-1');
    expect(where.start_date.lte).toBeInstanceOf(Date);
  });

  it('INV-TRUTH-004: sees an active HOD assignment after 50 rows', async () => {
    const assignments = Array.from({ length: 51 }, (_, index) => ({
      id: `assignment-${String(index).padStart(2, '0')}`,
      department_id: index === 50 ? 'dept-sci' : `dept-${index}`,
    }));
    const prisma = mockPrisma({
      hod_assignments: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(pageById(assignments, args)),
          ),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
  });

  it('INV-TRUTH-004: sees a direct department headship after 50 rows', async () => {
    const departments = Array.from({ length: 51 }, (_, index) => ({
      id: index === 50 ? 'dept-sci' : `dept-${index}`,
    }));
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      departments: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(pageById(departments, args)),
          ),
      },
    });

    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
  });

  it('INV-TRUTH-004: sees a TVET headship after 50 rows', async () => {
    const departments = Array.from({ length: 51 }, (_, index) => ({
      id: index === 50 ? 'dept-sci' : `trade-${index}`,
    }));
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      trade_departments: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(pageById(departments, args)),
          ),
      },
    });

    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod_tvet'] }),
    ).resolves.toBeUndefined();
  });

  it('INV-TRUTH-004: follows a subject teacher beyond 500 assignments', async () => {
    const teachers = Array.from({ length: 501 }, (_, index) => ({
      id: `teacher-assignment-${String(index).padStart(3, '0')}`,
      staff_id: index === 500 ? 'staff-late' : `staff-${index}`,
    }));
    const prisma = mockPrisma({
      staff_subject_assignments: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(pageById(teachers, args)),
          ),
      },
      staff_departments: {
        findMany: jest.fn().mockImplementation(({ where }) =>
          Promise.resolve([
            {
              id: 'staff-department-1',
              department_id: where.staff_id.in.includes('staff-late')
                ? 'dept-sci'
                : 'dept-other',
            },
          ]),
        ),
      },
    });

    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
  });

  it('INV-TRUTH-004: sees a teacher department beyond 500 memberships', async () => {
    const memberships = Array.from({ length: 501 }, (_, index) => ({
      id: `membership-${String(index).padStart(3, '0')}`,
      department_id: index === 500 ? 'dept-sci' : `dept-other-${index}`,
    }));
    const prisma = mockPrisma({
      staff_departments: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(pageById(memberships, args)),
          ),
      },
    });

    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
  });

  it('refuses when the subject maps ONLY to another department (the Science-HOD-verifies-History case)', async () => {
    const prisma = mockPrisma({
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-hist' }]),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps HOD workflow routes department-bound for a teacher+HOD', async () => {
    const prisma = mockPrisma({
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-hist' }]),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, {
        ...base,
        roles: ['teacher', 'hod'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('R76: hod_tvet with NO headship anywhere (incl. trade_departments) is refused', async () => {
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod_tvet'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('R76: hod_tvet with a trade_departments headship passes via the unmapped-allow path', async () => {
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      trade_departments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'trade-1' }]),
      },
      // TVET assessment: subject unmapped through staff_departments.
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const onUnmappedAllow = jest.fn().mockResolvedValue(undefined);
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['hod_tvet'],
      onUnmappedAllow,
    });
    // The trade headship query is user-keyed and tenant-scoped.
    const where = (prisma as any).trade_departments.findMany.mock.calls[0][0]
      .where;
    expect(where).toMatchObject({
      tenant_id: 't-1',
      hod_id: 'u-1',
      is_active: true,
    });
    expect(onUnmappedAllow).toHaveBeenCalled();
  });

  it('head_of_department_id headship (no hod_assignments row) also authorizes', async () => {
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      departments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'dept-sci' }]),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
  });

  it('unmapped subject (no staff assignments) allows AND fires the audit hook', async () => {
    const prisma = mockPrisma({
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    });
    const onUnmappedAllow = jest.fn().mockResolvedValue(undefined);
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['hod'],
      onUnmappedAllow,
    });
    expect(onUnmappedAllow).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentId: 'a-1',
        subjectId: 'subj-1',
        headshipDeptIds: ['dept-sci'],
      }),
    );
  });

  it('null subject_id (course-based assessment) allows via the audited path', async () => {
    const prisma = mockPrisma({
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ subject_id: null }),
      },
    });
    const onUnmappedAllow = jest.fn().mockResolvedValue(undefined);
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['hod'],
      onUnmappedAllow,
    });
    expect(onUnmappedAllow).toHaveBeenCalledWith(
      expect.objectContaining({ subjectId: null }),
    );
  });

  it('assertHodAuthorityAudited swallows an audit-write failure (best-effort — an audit hiccup must not 500 the verify)', async () => {
    const prisma = mockPrisma({
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const audit = {
      record: jest.fn().mockRejectedValue(new Error('audit insert failed')),
    };
    await expect(
      assertHodAuthorityAudited(prisma, audit, {
        ...base,
        roles: ['hod'],
        action: 'verify-hod',
      }),
    ).resolves.toBeUndefined();
    expect(audit.record).toHaveBeenCalled();
  });

  it('assertHodAuthorityAudited records the unmapped allow to audit_logs (free-form record API)', async () => {
    const prisma = mockPrisma({
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    await assertHodAuthorityAudited(prisma, audit, {
      ...base,
      roles: ['hod'],
      action: 'verify-hod',
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'assessment.verify-hod.unmapped_department_allow',
        resourceType: 'assessments',
        resourceId: 'a-1',
        tenantId: 't-1',
        userId: 'u-1',
      }),
    );
  });
});
