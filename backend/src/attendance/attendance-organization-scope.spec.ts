import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';
import {
  attendanceOrganizationSqlFilter,
  attendanceRecordOrganizationWhere,
} from './attendance-organization-scope.helper';

/**
 * INV-TENANCY-003 — GET /attendance/stats/school is labelled "school-wide
 * attendance statistics" and GET /attendance/trends "school-wide attendance
 * trends", but both aggregated every register in the TENANT: a two-school
 * tenant blended school B's registers into school A's cards and trend line.
 */
describe('attendance school-wide figures — organization scope', () => {
  const makePrisma = (
    profile: Record<string, unknown> | null,
    organizations: { id: string }[] = [{ id: 'only-school' }],
  ) => {
    const db = {
      profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
      organizations: { findMany: jest.fn().mockResolvedValue(organizations) },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      // FR-014: the labelled projection reads policy + counts in one snapshot.
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(),
      $queryRaw: jest.fn().mockResolvedValue([]),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    };
    db.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(db)),
    );
    return db;
  };

  it('filters the school stats by the caller school, through the register class', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
      school_id: null,
    });
    const service = new AttendanceStatsService(prisma as never);

    await service.getSchoolStats('u1');

    const where = prisma.attendance_entries.groupBy.mock.calls[0][0].where;
    expect(where.attendance_records).toEqual({
      tenant_id: 't1',
      // FR-016: the register's own school leaf, beside its class's school.
      organization_id: 'school-a',
      classes: { organization_id: 'school-a' },
    });
  });

  it('falls back to the pre-rename school_id column', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: null,
      school_id: 'school-a',
    });
    const service = new AttendanceStatsService(prisma as never);

    await service.getSchoolStats('u1');

    expect(
      prisma.attendance_entries.groupBy.mock.calls[0][0].where
        .attendance_records.classes,
    ).toEqual({ organization_id: 'school-a' });
  });

  it('refuses a profile school the route-authorizing role does not cover, instead of substituting the role school', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-b',
      school_id: null,
    });
    const service = new AttendanceStatsService(prisma as never);

    await expect(
      service.getSchoolStats('u1', undefined, {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('refuses an uncovered profile school on the trend aggregate too', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-b',
      school_id: null,
    });
    const service = new AttendanceTrendsService(prisma as never);

    await expect(
      service.getTrends('u1', 3, {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('uses the covered profile school when the role covers several schools', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-b',
      school_id: null,
    });
    const service = new AttendanceStatsService(prisma as never);

    await service.getSchoolStats('u1', undefined, {
      tenantWide: false,
      organizationIds: ['school-a', 'school-b'],
    });

    expect(
      prisma.attendance_entries.groupBy.mock.calls[0][0].where
        .attendance_records.classes,
    ).toEqual({ organization_id: 'school-b' });
  });

  it('refuses an ambiguous multi-school role scope without an authorized active school', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-c',
      school_id: null,
    });
    const service = new AttendanceStatsService(prisma as never);

    await expect(
      service.getSchoolStats('u1', undefined, {
        tenantWide: false,
        organizationIds: ['school-a', 'school-b'],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('derives the only organization when legacy profile context is absent', async () => {
    const prisma = makePrisma({ tenant_id: 't1' });
    const service = new AttendanceStatsService(prisma as never);

    await service.getSchoolStats('u1');

    expect(
      prisma.attendance_entries.groupBy.mock.calls[0][0].where
        .attendance_records,
    ).toEqual({
      tenant_id: 't1',
      // FR-016: the register's own school leaf, beside its class's school.
      organization_id: 'only-school',
      classes: { organization_id: 'only-school' },
    });
  });

  it('filters the trend aggregate by the caller school', async () => {
    const prisma = makePrisma({
      tenant_id: 't1',
      organization_id: 'school-a',
      school_id: null,
    });
    const service = new AttendanceTrendsService(prisma as never);

    await service.getTrends('u1', 3);

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.strings.join(' ')).toContain('c.organization_id =');
    expect(sql.values).toContain('school-a');
  });

  it('scopes a single-organization tenant trend to that organization', async () => {
    const prisma = makePrisma({ tenant_id: 't1' });
    const service = new AttendanceTrendsService(prisma as never);

    await service.getTrends('u1', 3);

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.strings.join(' ')).toContain('c.organization_id');
    expect(sql.values).toContain('only-school');
  });

  it('refuses to relabel a multi-school tenant total as school-wide', async () => {
    const prisma = makePrisma({ tenant_id: 't1' }, [
      { id: 'school-a' },
      { id: 'school-b' },
    ]);
    const service = new AttendanceStatsService(prisma as never);

    await expect(service.getSchoolStats('u1')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('always exposes organization predicates', () => {
    expect(attendanceRecordOrganizationWhere('school-a')).toEqual({
      organization_id: 'school-a',
      classes: { organization_id: 'school-a' },
    });
    // FR-016: the raw filter predicates the register and entry leaf columns.
    const filter =
      attendanceOrganizationSqlFilter('school-a').strings.join(' ');
    expect(filter).toContain('r.organization_id =');
    expect(filter).toContain('e.organization_id = r.organization_id');
    expect(
      attendanceOrganizationSqlFilter('school-a').strings.join(' '),
    ).toContain('c.organization_id');
  });
});
