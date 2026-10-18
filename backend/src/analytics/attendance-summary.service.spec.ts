import { AttendanceSummaryService } from './attendance-summary.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('AttendanceSummaryService', () => {
  let service: AttendanceSummaryService;
  let prisma: {
    students: { count: jest.Mock };
    $queryRaw: jest.Mock;
    tenants: { findUnique: jest.Mock };
  };
  let dashboard: { getTenantId: jest.Mock };

  beforeEach(() => {
    prisma = {
      students: { count: jest.fn() },
      $queryRaw: jest.fn(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    };
    dashboard = { getTenantId: jest.fn() };
    service = new AttendanceSummaryService(
      prisma as unknown as PrismaService,
      dashboard as unknown as StatsDashboardService,
    );
  });

  it('returns the empty summary when the caller has no tenant', async () => {
    dashboard.getTenantId.mockResolvedValue(null);
    const result = await service.getAttendanceSummary('u1');
    expect(result.totalStudents).toBe(0);
    expect(result.weeklyTrend).toEqual([]);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('scopes counts/aggregates to the JWT tenant and assembles real numbers', async () => {
    dashboard.getTenantId.mockResolvedValue('tenant-1');
    prisma.students.count.mockResolvedValue(150);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(
      new Date(),
    );
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { day: today, status: 'present', count: 120 },
        { day: today, status: 'absent', count: 30 },
      ])
      .mockResolvedValueOnce([
        { total: 10, present: 9 },
        { total: 10, present: 5 },
      ]);

    const result = await service.getAttendanceSummary('u1');

    expect(dashboard.getTenantId).toHaveBeenCalledWith('u1');
    expect(prisma.students.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        deleted_at: null,
        current_status: 'active',
      },
    });
    expect(result.totalStudents).toBe(150);
    expect(result.overallAttendanceRate).toBe(80); // 120/150
    expect(result.absentToday).toBe(30);
    expect(result.chronicAbsence).toBe(1); // one student at 50%
  });

  it('R101: propagates a tagged database failure instead of returning HTTP-200-shaped zeros', async () => {
    dashboard.getTenantId.mockResolvedValue('tenant-1');
    prisma.students.count.mockRejectedValue(
      new Error('attendance DB unavailable R101'),
    );
    await expect(service.getAttendanceSummary('u1')).rejects.toThrow(
      'attendance DB unavailable R101',
    );
  });

  it('preserves a successful empty attendance dataset as the real zero summary', async () => {
    dashboard.getTenantId.mockResolvedValue('tenant-empty');
    prisma.students.count.mockResolvedValue(0);
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const result = await service.getAttendanceSummary('u1');

    expect(result).toEqual({
      totalStudents: 0,
      overallAttendanceRate: 0,
      attendanceRateDelta: 0,
      absentToday: 0,
      lateArrivals: 0,
      lateArrivalsDelta: 0,
      chronicAbsence: 0,
      weeklyTrend: [],
    });
    expect(prisma.students.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-empty',
        deleted_at: null,
        current_status: 'active',
      },
    });
  });
});
