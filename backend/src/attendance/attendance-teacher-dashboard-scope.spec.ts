import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceStatsController } from './attendance-stats.controller';
import { AttendanceStatsService } from './attendance-stats.service';

/**
 * INV-TENANCY-021 — a teacher dashboard read names a teacher; the caller's
 * school scope must cover that teacher's school, and the register aggregate
 * must carry the caller's school predicate. Before this, the privileged path
 * returned early with no school check (attendance-teacher-scope.helper.ts) and
 * the aggregate counted every register of the tenant.
 *
 * INV-TRUTH-033 — the teacher dashboard's required-student count must use the
 * same enrolment window as the marking guard (validateStudentEnrollmentsForClass),
 * not a current-status filter, and must not drop withdrawn students from history.
 */
describe('attendance teacher dashboard — school scope and enrolment window', () => {
  const makePrisma = (
    targetOrganizationId: string | null,
    userRoles: { role: string; organization_id: string | null }[] = [
      { role: 'principal', organization_id: 'school-a' },
    ],
  ) => ({
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    user_roles: { findMany: jest.fn().mockResolvedValue(userRoles) },
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          targetOrganizationId === null
            ? null
            : { organization_id: targetOrganizationId },
        ),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        total_sessions: 0,
        marked_sessions: 0,
        present_entries: 0,
        total_entries: 0,
      },
    ]),
  });

  it('refuses a school-scoped principal a teacher from another school', async () => {
    const prisma = makePrisma('school-b');
    const service = new AttendanceStatsService(prisma as never);

    await expect(
      service.getTeacherStats('principal-a', 'teacher-b', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('confines the register aggregate to the caller school for an in-scope teacher', async () => {
    const prisma = makePrisma('school-a');
    const service = new AttendanceStatsService(prisma as never);

    await service.getTeacherStats('principal-a', 'teacher-a', {
      tenantWide: false,
      organizationIds: ['school-a'],
    });

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toContainEqual(['school-a']);
  });

  it('keeps a tenant-wide caller unconfined by school', async () => {
    const prisma = makePrisma('school-b', [
      { role: 'admin', organization_id: null },
    ]);
    const service = new AttendanceStatsService(prisma as never);

    await service.getTeacherStats('admin-1', 'teacher-b', {
      tenantWide: true,
      organizationIds: [],
    });

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values.some((value) => Array.isArray(value))).toBe(false);
  });

  it('lets a teacher read their own dashboard without a staff-school lookup', async () => {
    const prisma = makePrisma(null);
    const service = new AttendanceStatsService(prisma as never);

    await expect(
      service.getTeacherStats('teacher-a', 'teacher-a', {
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    ).resolves.toEqual(expect.objectContaining({ totalSessions: 0 }));
  });

  it('counts required students with the marking enrolment window, not current status', async () => {
    const prisma = makePrisma('school-a');
    const service = new AttendanceStatsService(prisma as never);

    await service.getTeacherStats('teacher-a', 'teacher-a');

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const text = sql.strings.join(' ');
    expect(text).toContain('se.enrollment_date <= tr.date');
    expect(text).toContain(
      'se.completion_date IS NULL OR se.completion_date >= tr.date',
    );
    expect(text).toContain(
      "se.deleted_at IS NULL OR se.deleted_at >= (tr.date::timestamp AT TIME ZONE 'UTC')",
    );
    expect(text).not.toContain("se.status IN ('active', 'enrolled')");
    expect(text).not.toContain('s.deleted_at IS NULL');
  });

  it('forwards the caller school scope from the controller to the service', async () => {
    const service = { getTeacherStats: jest.fn().mockResolvedValue({}) };
    const controller = new AttendanceStatsController(service as never);
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    await controller.getTeacherStats(
      {
        user: { sub: 'principal-a' },
        userRoles: ['principal'],
        organizationScope,
      } as never,
      'teacher-b',
    );

    expect(service.getTeacherStats).toHaveBeenCalledWith(
      'principal-a',
      'teacher-b',
      organizationScope,
    );
  });
});
