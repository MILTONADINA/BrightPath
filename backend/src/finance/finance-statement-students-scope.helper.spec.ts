import { ForbiddenException } from '@nestjs/common';
import {
  listStatementStudentsScoped,
  resolveStatementStudentScope,
} from './finance-statement-students-scope.helper';

/**
 * INV-TENANCY-003 — the statement-student picker is labelled per-school and
 * must be a per-school figure. `school_id` reached the DTO and stopped there.
 */
describe('statement students — school scope', () => {
  const basePrisma = (
    profile: Record<string, unknown> | null,
    options: {
      organizations?: { id: string }[];
      roleRows?: { role: string; organization_id?: string | null }[];
    } = {},
  ) => ({
    // US-52.1 / FR-002: the list reads rows and count in one snapshot.
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
    profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
    organizations: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string } }) =>
          (options.organizations ?? [{ id: 'school-a' }]).find(
            (org) => org.id === where.id,
          ) ?? null,
      ),
      findMany: jest
        .fn()
        .mockResolvedValue(options.organizations ?? [{ id: 'school-a' }]),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          options.roleRows ?? [{ role: 'bursar', organization_id: 'school-a' }],
        ),
    },
    students: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  });

  const makePrisma = (...args: Parameters<typeof basePrisma>) => {
    const fake = basePrisma(...args);
    return Object.assign(fake, {
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(fake)),
    });
  };

  it('US-52.1 FR-002 the statement student page labels page_count and cohort_total from one snapshot', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
      school_id: 'school-a',
    });
    prisma.students.findMany.mockResolvedValueOnce([
      {
        id: 's1',
        admission_number: 'A1',
        first_name: 'A',
        last_name: 'B',
        created_at: new Date('2026-01-01T00:00:00Z'),
        profiles: { full_name: 'A B', email: null },
      },
      {
        id: 's2',
        admission_number: 'A2',
        first_name: 'C',
        last_name: 'D',
        created_at: new Date('2026-01-02T00:00:00Z'),
        profiles: { full_name: 'C D', email: null },
      },
    ]);
    prisma.students.count.mockResolvedValueOnce(4);

    const result = await listStatementStudentsScoped(
      prisma as never,
      'bursar-1',
      { limit: 1 },
    );

    expect(result.meta).toMatchObject({
      total: 4,
      cohort_total: 4,
      page_count: 1,
      limit: 1,
      hasMore: true,
      completeness: 'SNAPSHOT',
    });
    expect(result.meta).toHaveProperty(
      'scope_digest',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
  });

  it("filters students by the bursar's own school", async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
      school_id: 'school-a',
    });

    await listStatementStudentsScoped(prisma as never, 'bursar-a', {
      limit: 100,
      requestedSchoolId: 'school-a',
    });

    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      deleted_at: null,
      organization_id: 'school-a',
    });
    expect(prisma.students.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        deleted_at: null,
        organization_id: 'school-a',
      },
    });
    expect(
      prisma.students.findMany.mock.calls[0][0].select.profiles.select,
    ).toEqual({ full_name: true, email: true });
  });

  it('INV-CONTRACT-008 emits the selected school without reading profiles.school_id', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
    });
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-a',
        admission_number: 'A-1',
        first_name: 'Ada',
        last_name: 'Mensah',
        created_at: new Date('2026-01-01T00:00:00Z'),
        profiles: { full_name: 'Ada Mensah', email: 'ada@example.test' },
      },
    ]);
    prisma.students.count.mockResolvedValue(1);

    const result = await listStatementStudentsScoped(
      prisma as never,
      'bursar-a',
      { requestedSchoolId: 'school-a' },
    );

    expect(result.data[0].profiles).toEqual({
      full_name: 'Ada Mensah',
      email: 'ada@example.test',
      school_id: 'school-a',
    });
    expect(
      prisma.students.findMany.mock.calls[0][0].select.profiles.select,
    ).not.toHaveProperty('school_id');
    expect(
      prisma.profiles.findUnique.mock.calls[0][0].select,
    ).not.toHaveProperty('school_id');
  });

  it('refuses a school the caller holds no authority in', async () => {
    const prisma = makePrisma(
      { tenant_id: 't1', organization_id: 'school-a', school_id: 'school-a' },
      {
        organizations: [{ id: 'school-a' }, { id: 'school-b' }],
        roleRows: [{ role: 'bursar', organization_id: 'school-a' }],
      },
    );

    await expect(
      resolveStatementStudentScope(prisma as never, 'bursar-a', 'school-b'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a school outside the tenant', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
      school_id: 'school-a',
    });

    await expect(
      resolveStatementStudentScope(prisma as never, 'bursar-a', 'school-x'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets a tenant-wide caller select another school explicitly', async () => {
    const prisma = makePrisma(
      { tenant_id: 't1', organization_id: null, school_id: null },
      {
        organizations: [{ id: 'school-a' }, { id: 'school-b' }],
        roleRows: [{ role: 'admin', organization_id: null }],
      },
    );

    await expect(
      resolveStatementStudentScope(prisma as never, 'admin-1', 'school-b'),
    ).resolves.toEqual({ tenantId: 't1', organizationId: 'school-b' });
  });

  it('derives a single authorized school when profile context is absent', async () => {
    const prisma = makePrisma(
      { tenant_id: 't1' },
      {
        organizations: [{ id: 'school-a' }],
        roleRows: [{ role: 'bursar', organization_id: 'school-a' }],
      },
    );

    await listStatementStudentsScoped(prisma as never, 'admin-1', {});

    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      deleted_at: null,
      organization_id: 'school-a',
    });
  });

  it('refuses an omitted school when tenant-wide scope is ambiguous', async () => {
    const prisma = makePrisma(
      { tenant_id: 't1', organization_id: null, school_id: null },
      {
        organizations: [{ id: 'school-a' }, { id: 'school-b' }],
        roleRows: [{ role: 'admin', organization_id: null }],
      },
    );

    await expect(
      listStatementStudentsScoped(prisma as never, 'admin-1', {}),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('returns an empty page for a caller with no tenant', async () => {
    const prisma = makePrisma(null);

    await expect(
      listStatementStudentsScoped(prisma as never, 'nobody', { limit: 25 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
  });
});
