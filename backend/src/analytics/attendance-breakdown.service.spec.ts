import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceBreakdownService } from './attendance-breakdown.service';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

describe('AttendanceBreakdownService', () => {
  let service: AttendanceBreakdownService;
  let groupBy: jest.Mock;
  let getTenantId: jest.Mock;

  beforeEach(async () => {
    groupBy = jest.fn();
    getTenantId = jest.fn().mockResolvedValue('tenant-1');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceBreakdownService,
        {
          provide: PrismaService,
          useValue: {
            attendance_entries: {
              findMany: jest.fn().mockResolvedValue([]),
              groupBy,
            },
          },
        },
        { provide: StatsDashboardService, useValue: { getTenantId } },
      ],
    }).compile();

    service = module.get(AttendanceBreakdownService);
  });

  it('returns an empty breakdown when the user has no tenant', async () => {
    getTenantId.mockResolvedValue(null);
    const result = await service.getAttendanceBreakdown('user-1');
    expect(result).toEqual({ total: 0, slices: [] });
    expect(groupBy).not.toHaveBeenCalled();
  });

  it('computes present/absent/late percentages from real entries scoped to the tenant', async () => {
    groupBy.mockResolvedValue([
      { status: 'present', _count: { _all: 88 } },
      { status: 'absent', _count: { _all: 8 } },
      { status: 'late', _count: { _all: 4 } },
    ]);

    const result = await service.getAttendanceBreakdown('user-1');

    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
    );
    expect(result.total).toBe(100);
    expect(result.slices).toEqual([
      { status: 'present', label: 'Present', count: 88, percentage: 88 },
      { status: 'absent', label: 'Absent', count: 8, percentage: 8 },
      { status: 'late', label: 'Late', count: 4, percentage: 4 },
    ]);
  });

  it('normalizes status casing and reports zero percentages for missing statuses', async () => {
    groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 3 } },
      { status: 'Absent', _count: { _all: 1 } },
    ]);

    const result = await service.getAttendanceBreakdown('user-1');

    expect(result.total).toBe(4);
    const present = result.slices.find((s) => s.status === 'present');
    const late = result.slices.find((s) => s.status === 'late');
    expect(present).toMatchObject({ count: 3, percentage: 75 });
    expect(late).toMatchObject({ count: 0, percentage: 0 });
  });

  it('returns zero percentages (not NaN) when there are no entries', async () => {
    groupBy.mockResolvedValue([]);
    const result = await service.getAttendanceBreakdown('user-1');
    expect(result.total).toBe(0);
    expect(result.slices.every((s) => s.percentage === 0)).toBe(true);
  });
});
