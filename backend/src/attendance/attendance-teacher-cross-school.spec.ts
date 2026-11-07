import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceStatsService } from './attendance-stats.service';

/**
 * INV-TENANCY-021 — a cross-teacher dashboard read is confined to the schools
 * where the caller holds a LEADERSHIP role row. The route's guard scope is
 * built from every row that authorizes the staff-read route, so a principal at
 * school A who also holds a teacher row at school B arrives with scope {A, B}.
 * That teacher row must not donate school B to a cross-teacher read.
 */
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

describe('attendance teacher dashboard — leadership-only cross-school scope', () => {
  const makePrisma = (
    userRoles: { role: string; organization_id: string | null }[],
    targetOrganizationId: string,
  ) => ({
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    user_roles: { findMany: jest.fn().mockResolvedValue(userRoles) },
    staff: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: targetOrganizationId }]),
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

  // The scope the RolesGuard computes for a route admitting TEACHER: the
  // principal row at A and the teacher row at B both authorize the route.
  const guardScope = {
    tenantWide: false,
    organizationIds: [SCHOOL_A, SCHOOL_B],
  };

  it('refuses a principal at A reading a teacher at B, even with a teacher row at B', async () => {
    const prisma = makePrisma(
      [
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ],
      SCHOOL_B,
    );
    const service = new AttendanceStatsService(prisma as never);

    await expect(
      service.getTeacherStats('principal-a', 'teacher-b', guardScope),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('lets a principal at A read a teacher at A, confined to school A', async () => {
    const prisma = makePrisma(
      [
        { role: 'principal', organization_id: SCHOOL_A },
        { role: 'teacher', organization_id: SCHOOL_B },
      ],
      SCHOOL_A,
    );
    const service = new AttendanceStatsService(prisma as never);

    await service.getTeacherStats('principal-a', 'teacher-a', guardScope);

    const sql = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toContainEqual([SCHOOL_A]);
    expect(sql.values).not.toContainEqual([SCHOOL_B]);
  });
});
