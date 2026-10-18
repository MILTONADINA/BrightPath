import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import {
  fetchAttendanceReport,
  fetchClassPerformanceReport,
} from '@/lib/api/report-datasets';

describe('canonical report dataset API', () => {
  beforeEach(() => get.mockReset());

  it('gets attendance through Nest with the complete validated query', async () => {
    const data = { attendanceRate: '100.0', studentStats: [] };
    get.mockResolvedValue({ data });
    await expect(
      fetchAttendanceReport({
        classSectionId: 'section-tagged',
        startDate: '2026-08-01',
        endDate: '2026-08-14',
      }),
    ).resolves.toBe(data);
    expect(get).toHaveBeenCalledWith('/analytics/reports/attendance', {
      params: {
        classSectionId: 'section-tagged',
        startDate: '2026-08-01',
        endDate: '2026-08-14',
      },
    });
  });

  it('gets class performance through Nest with its academic-year scope', async () => {
    const data = { avgScore: '72.5', grades: [] };
    get.mockResolvedValue({ data });
    await expect(
      fetchClassPerformanceReport({
        classSectionId: 'section-tagged',
        academicYearId: 'year-tagged',
      }),
    ).resolves.toBe(data);
    expect(get).toHaveBeenCalledWith(
      '/analytics/reports/class-performance',
      {
        params: {
          classSectionId: 'section-tagged',
          academicYearId: 'year-tagged',
        },
      },
    );
  });
});
