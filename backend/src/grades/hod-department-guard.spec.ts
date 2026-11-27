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
// department_id) and binds the assessment to subjects.department_id. Missing or
// unmapped canonical relationships fail closed.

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
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: 'dept-sci' }),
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

  it('resolves the canonical subject department inside the caller tenant', async () => {
    const prisma = mockPrisma();
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).resolves.toBeUndefined();
    expect((prisma as any).subjects.findFirst).toHaveBeenCalledWith({
      where: { id: 'subj-1', tenant_id: 't-1' },
      select: { department_id: true },
    });
  });

  it('refuses when the subject maps ONLY to another department (the Science-HOD-verifies-History case)', async () => {
    const prisma = mockPrisma({
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: 'dept-hist' }),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps HOD workflow routes department-bound for a teacher+HOD', async () => {
    const prisma = mockPrisma({
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: 'dept-hist' }),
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

  it('R76: hod_tvet with a trade headship passes only for a mapped subject department', async () => {
    const prisma = mockPrisma({
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      trade_departments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'dept-sci' }]),
      },
    });
    await assertHodDepartmentAuthority(prisma, {
      ...base,
      roles: ['hod_tvet'],
    });
    // The trade headship query is user-keyed and tenant-scoped.
    const where = (prisma as any).trade_departments.findMany.mock.calls[0][0]
      .where;
    expect(where).toMatchObject({
      tenant_id: 't-1',
      hod_id: 'u-1',
      is_active: true,
    });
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

  it('fails closed when the canonical subject department is unmapped', async () => {
    const prisma = mockPrisma({
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: null }),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toThrow('mapped subject department');
  });

  it('fails closed when the assessment has no canonical subject relation', async () => {
    const prisma = mockPrisma({
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ subject_id: null }),
      },
    });
    await expect(
      assertHodDepartmentAuthority(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toThrow('mapped subject department');
  });

  it('assertHodAuthorityAudited denies an unmapped target before any audit side effect', async () => {
    const prisma = mockPrisma({
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ department_id: null }),
      },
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
    ).rejects.toThrow('mapped subject department');
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('assertHodAuthorityAudited preserves a mapped HOD transition', async () => {
    const prisma = mockPrisma();
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    await expect(
      assertHodAuthorityAudited(prisma, audit, {
        ...base,
        roles: ['hod'],
        action: 'verify-hod',
      }),
    ).resolves.toBeUndefined();
    // INV-SEC-010: the allowed decision is recorded (this previously asserted
    // the absence of the audit row, which encoded the dropped-audit defect).
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't-1',
        userId: 'u-1',
        action: 'verify-hod',
        resourceId: 'a-1',
      }),
    );
  });
});
