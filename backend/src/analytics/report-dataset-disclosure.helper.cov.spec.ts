import { DomainException } from '../common/errors/domain.exception';
import {
  ATTENDANCE_STATUS_PROJECTION,
  attendanceProjectionRequest,
  assertAnonymizationAnalysed,
  projectAnonymizedAttendance,
  type ReportDisclosureScope,
} from './report-dataset-disclosure.helper';
import type { DisclosureAnalysis } from '../privacy-rights/disclosure-analysis.helper';

const scope: ReportDisclosureScope = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  recipientUserId: 'user-1',
};

const analysis: DisclosureAnalysis = {
  projectionId: ATTENDANCE_STATUS_PROJECTION.projectionId,
  version: 3,
  authorRef: 'author',
  reviewerRef: 'reviewer',
  outcome: 'APPROVED',
  minimumCohort: 2,
  cohortRef: 'class_section:sec-1',
  fields: [...ATTENDANCE_STATUS_PROJECTION.fields],
  joins: [...ATTENDANCE_STATUS_PROJECTION.joins],
  recipientContext: ATTENDANCE_STATUS_PROJECTION.recipientContext,
  repeatedQueryBound: 5,
};

const dataset = {
  totalRecords: 8,
  presentCount: 4,
  absentCount: 1,
  lateCount: 2,
  studentStats: [{ studentId: 's1' }, { studentId: 's2' }, { studentId: 's3' }],
} as never;

describe('report dataset disclosure', () => {
  it('builds the attendance projection request', () => {
    expect(attendanceProjectionRequest('sec-1', 2)).toMatchObject({
      projectionId: ATTENDANCE_STATUS_PROJECTION.projectionId,
      cohortRef: 'class_section:sec-1',
      priorOverlappingQueries: 2,
    });
  });

  it('denies a missing analysis and a restricted verdict', async () => {
    await expect(
      assertAnonymizationAnalysed(
        { find: async () => null },
        scope,
        attendanceProjectionRequest('sec-1', 0),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    const self = { ...analysis, reviewerRef: analysis.authorRef };
    await expect(
      assertAnonymizationAnalysed(
        {
          find: async (got, id) => {
            expect(got).toEqual(scope);
            expect(id).toBe(analysis.projectionId);
            return self;
          },
        },
        scope,
        attendanceProjectionRequest('sec-1', 0),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: { reason: 'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT' },
      }),
    });
  });

  it('returns the approved analysis', async () => {
    await expect(
      assertAnonymizationAnalysed(
        { find: async () => analysis },
        scope,
        attendanceProjectionRequest('sec-1', 0),
      ),
    ).resolves.toBe(analysis);
  });

  it('denies when the ledger is missing, the cohort is small, or differencing hits', async () => {
    await expect(
      projectAnonymizedAttendance(null, analysis, scope, 'sec-1', dataset),
    ).rejects.toBeInstanceOf(DomainException);
    const tiny = { ...dataset, studentStats: [{ studentId: 's1' }] };
    const ledger = {
      priorCohorts: jest.fn().mockResolvedValue([]),
      record: jest.fn(),
    };
    await expect(
      projectAnonymizedAttendance(ledger, analysis, scope, 'sec-1', tiny),
    ).rejects.toBeInstanceOf(DomainException);
    ledger.priorCohorts.mockResolvedValue([new Set(['s1', 's2'])]);
    await expect(
      projectAnonymizedAttendance(ledger, analysis, scope, 'sec-1', dataset),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('suppresses small cells and records the released cohort', async () => {
    const ledger = {
      priorCohorts: jest.fn().mockResolvedValue([new Set(['other'])]),
      record: jest.fn(),
    };
    const report = await projectAnonymizedAttendance(
      ledger,
      analysis,
      scope,
      'sec-1',
      dataset,
    );
    expect(report.label).toBe('ANONYMIZED');
    expect(report.cohortSize).toBe(3);
    expect(report.cells.find((c) => c.key === 'absent')).toMatchObject({
      suppressed: true,
      count: null,
    });
    expect(report.denominator).toBe(8);
    expect(ledger.record).toHaveBeenCalledWith(
      scope,
      analysis.projectionId,
      'class_section:sec-1',
      expect.any(Set),
    );
  });

  it('denies when the overlapping-query bound is exceeded', async () => {
    const tight = { ...analysis, repeatedQueryBound: 1 };
    const ledger = {
      priorCohorts: jest.fn().mockResolvedValue([new Set(['s1'])]),
      record: jest.fn(),
    };
    await expect(
      projectAnonymizedAttendance(ledger, tight, scope, 'sec-1', dataset),
    ).rejects.toBeInstanceOf(DomainException);
    expect(ledger.record).not.toHaveBeenCalled();
  });
});
