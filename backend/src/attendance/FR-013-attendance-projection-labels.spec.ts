import { AttendanceStatsService } from './attendance-stats.service';
import {
  countAttendanceEntries,
  labelAttendanceProjection,
  projectAttendanceRate,
} from './attendance-projection-counts.helper';

jest.mock('./attendance-read-scope.helper', () => ({
  attendanceRecordReadWhere: jest.fn(async (_p, tenantId: string) => ({
    tenant_id: tenantId,
  })),
}));

// Row FR-013 (BP-ATTENDANCE-PROJECTION-001): a projection states its numerator,
// denominator, exclusions, period, timezone and policy version. UNMARKED is an
// excluded count, never absence.
describe('FR-013 attendance projection labels', () => {
  it('reports UNMARKED as an explicit exclusion outside the denominator', () => {
    const projection = projectAttendanceRate(
      countAttendanceEntries([
        { status: 'present', _count: { status: 3 } },
        { status: 'absent', _count: { status: 1 } },
        { status: null, _count: { status: 5 } },
      ]),
    );
    expect(projection.numerator).toBe(3);
    expect(projection.denominator).toBe(4);
    expect(projection.exclusions).toEqual({ unmarked: 5 });
    expect(projection.unmarked).toBe(5);
    expect(projection.absent).toBe(1);
  });

  it('labels period, timezone and unversioned policy on the projection', () => {
    const labelled = labelAttendanceProjection(
      projectAttendanceRate(countAttendanceEntries([])),
      {
        timezone: 'Africa/Nairobi',
        period: { startDate: '2026-11-02', endDate: '2026-11-06' },
        policy: { source: 'LEGACY_UNVERSIONED', version: null },
      },
    );
    expect(labelled.timezone).toBe('Africa/Nairobi');
    expect(labelled.period).toEqual({
      startDate: '2026-11-02',
      endDate: '2026-11-06',
    });
    expect(labelled.policy).toEqual({
      source: 'LEGACY_UNVERSIONED',
      version: null,
    });
    expect(labelled.rateState).toBe('NO_MARKED_ENTRIES');
  });

  it('service path: getClassStats returns labelled counts from the tenant timezone', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      attendance_entries: {
        groupBy: jest.fn().mockResolvedValue([
          { status: 'present', _count: { status: 2 } },
          { status: 'late', _count: { status: 1 } },
          { status: null, _count: { status: 4 } },
        ]),
      },
    };
    const service = new AttendanceStatsService(prisma as never);
    const day = new Date('2026-11-09T00:00:00Z');

    const stats = await service.getClassStats('u-1', 'c-1', day, ['teacher']);

    expect(prisma.tenants.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 't-1' } }),
    );
    expect(stats.timezone).toBe('Africa/Nairobi');
    expect(stats.period).toEqual({
      startDate: '2026-11-09',
      endDate: '2026-11-09',
    });
    expect(stats.policy).toEqual({
      source: 'LEGACY_UNVERSIONED',
      version: null,
    });
    expect(stats.numerator).toBe(2);
    expect(stats.denominator).toBe(3);
    expect(stats.exclusions).toEqual({ unmarked: 4 });
  });
});
