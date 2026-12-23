import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertAttendanceTeacherScope } from './attendance-teacher-scope.helper';
import { computeAttendanceTeacherStats } from './attendance-teacher-stats.helper';

/**
 * Edges of GET /attendance/stats/teacher/:teacherId that the retired
 * assertion-free "null request" sweeps only executed (G6.4): a request with
 * no resolved roles, and a register aggregate that returns no row.
 */
describe('attendance teacher dashboard edges', () => {
  describe('assertAttendanceTeacherScope with no resolved roles', () => {
    it("refuses another teacher's dashboard with 403", () => {
      expect(() =>
        assertAttendanceTeacherScope(undefined, 'user-1', 'user-2'),
      ).toThrow(
        new ForbiddenException(
          'You may only view your own teacher attendance dashboard',
        ),
      );
    });

    it('admits the caller reading their own dashboard', () => {
      expect(() =>
        assertAttendanceTeacherScope(undefined, 'user-1', 'user-1'),
      ).not.toThrow();
    });

    it('refuses an empty caller id even against an empty teacher id', () => {
      expect(() => assertAttendanceTeacherScope(undefined, '', '')).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('computeAttendanceTeacherStats when the aggregate returns no row', () => {
    function prismaAnswering(rows: unknown[]) {
      const queryRaw = jest.fn().mockResolvedValue(rows);
      const prisma: PrismaService = Object.assign(
        Object.create(PrismaService.prototype),
        {
          tenants: {
            findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
          },
          $queryRaw: queryRaw,
        },
      );
      return { prisma, queryRaw };
    }

    it('reports zero sessions and a 0 rate instead of NaN', async () => {
      const { prisma, queryRaw } = prismaAnswering([]);

      await expect(
        computeAttendanceTeacherStats(prisma, 'tenant-1', 'teacher-1', [
          'school-1',
        ]),
      ).resolves.toEqual({
        totalSessions: 0,
        pendingSessions: 0,
        markedSessions: 0,
        attendanceRate: 0,
      });

      // The one aggregate is bound to the tenant, the teacher and the school.
      expect(queryRaw).toHaveBeenCalledTimes(1);
      const [sql] = queryRaw.mock.calls[0];
      expect(sql.values).toEqual(
        expect.arrayContaining(['tenant-1', 'teacher-1', ['school-1']]),
      );
    });
  });
});
