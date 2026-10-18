jest.mock('./attendance-report-dataset.helper', () => ({
  buildAttendanceReportDataset: jest.fn(),
}));
jest.mock('./class-performance-report-dataset.helper', () => ({
  buildClassPerformanceReportDataset: jest.fn(),
}));

import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { buildAttendanceReportDataset } from './attendance-report-dataset.helper';
import { buildClassPerformanceReportDataset } from './class-performance-report-dataset.helper';
import { ReportDatasetsService } from './report-datasets.service';

describe('ReportDatasetsService', () => {
  const prisma = {} as PrismaService;
  const context = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    authorizedRoleRows: [{ role: 'principal', organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as AnalyticsAccessContext;
  const service = new ReportDatasetsService(prisma);

  beforeEach(() => jest.clearAllMocks());

  it('delegates attendance to the canonical dataset builder', async () => {
    const query = {
      classSectionId: 'section-1',
      startDate: '2026-08-01',
      endDate: '2026-08-14',
    };
    jest.mocked(buildAttendanceReportDataset).mockResolvedValue({
      totalStudents: 0,
    } as never);
    await expect(service.attendance(context, query)).resolves.toEqual({
      totalStudents: 0,
    });
    expect(buildAttendanceReportDataset).toHaveBeenCalledWith(
      prisma,
      context,
      query,
    );
  });

  it('delegates class performance to the canonical dataset builder', async () => {
    const query = { classSectionId: 'section-1', academicYearId: 'year-1' };
    jest.mocked(buildClassPerformanceReportDataset).mockResolvedValue({
      totalStudents: 0,
    } as never);
    await expect(service.classPerformance(context, query)).resolves.toEqual({
      totalStudents: 0,
    });
    expect(buildClassPerformanceReportDataset).toHaveBeenCalledWith(
      prisma,
      context,
      query,
    );
  });
});
