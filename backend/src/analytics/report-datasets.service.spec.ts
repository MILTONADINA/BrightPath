import { assertRegulatorSubmissionValid as f49AssertRegulatorSubmissionValid } from '../alumni-outcomes/alumni-regulator-schema.helper';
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

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0731-AC-001 rejects a regulator submission built for another regulator schema and any classification of nonresponse as unemployment', () => {
    const registry = [
      {
        regulator: 'NITA',
        version: '2026.1',
        current: true,
        minimum_dataset: ['cohort_year', 'employed_count'],
        authority_ref: 'AUTH-NITA',
      },
    ];
    const nitaShaped = {
      regulator: 'NITA',
      schema_regulator: 'NITA',
      schema_version: '2026.1',
      authority_ref: 'AUTH-NITA',
      dataset_fields: ['cohort_year', 'employed_count'],
    };
    expect(() =>
      f49AssertRegulatorSubmissionValid(nitaShaped, registry),
    ).not.toThrow();
    // The same NITA-shaped file submitted to another regulator is refused.
    const reasonsOf = (
      input: typeof nitaShaped & { category_mapping?: Record<string, string> },
    ) => {
      try {
        f49AssertRegulatorSubmissionValid(input, registry);
      } catch (error) {
        return error as { code: string; details: Record<string, unknown> };
      }
      return null;
    };
    expect(reasonsOf({ ...nitaShaped, regulator: 'TVETA' })).toMatchObject({
      code: 'ALUMNI.REGULATOR.SCHEMA_MISMATCH',
      details: {
        reasons: ['SCHEMA_REGULATOR_MISMATCH', 'SCHEMA_NOT_APPROVED'],
      },
    });
    // Nonresponse classified as unemployment (or any outcome) is rejected.
    for (const target of ['UNEMPLOYED', 'EMPLOYED']) {
      expect(
        reasonsOf({ ...nitaShaped, category_mapping: { NONRESPONSE: target } }),
      ).toMatchObject({
        code: 'ALUMNI.OUTCOME.DENOMINATOR_REJECTED',
      });
    }
    expect(
      reasonsOf({
        ...nitaShaped,
        category_mapping: { NONRESPONSE: 'NONRESPONSE' },
      }),
    ).toBeNull();
  });
});
