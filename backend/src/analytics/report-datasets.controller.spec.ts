import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { DisclosureAnalysis } from '../privacy-rights/disclosure-analysis.helper';
import { buildAttendanceReportDataset } from './attendance-report-dataset.helper';
import { ReportDatasetsController } from './report-datasets.controller';
import {
  ATTENDANCE_REPORT_ROLES,
  CLASS_PERFORMANCE_REPORT_ROLES,
  resolveAuthorizedReportSection,
} from './report-dataset-access.helper';
import {
  ATTENDANCE_STATUS_PROJECTION,
  ReportDisclosureQueryLedger,
} from './report-dataset-disclosure.helper';
import { ReportDatasetsService } from './report-datasets.service';

jest.mock('./attendance-report-dataset.helper', () => ({
  buildAttendanceReportDataset: jest.fn(),
}));
jest.mock('./report-dataset-access.helper', () => ({
  ...jest.requireActual('./report-dataset-access.helper'),
  resolveAuthorizedReportSection: jest.fn(),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const req = {
  user: { sub: 'user-1', tenant_id: TENANT },
  authorizedRoleRows: [{ role: 'principal', organization_id: 'school-1' }],
};

describe('ReportDatasetsController', () => {
  const reports = {
    attendance: jest.fn().mockResolvedValue({ totalStudents: 1 }),
    classPerformance: jest.fn().mockResolvedValue({ totalStudents: 2 }),
  };
  const controller = new ReportDatasetsController(
    reports as unknown as ReportDatasetsService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('delegates attendance with the server-attached tenant/school scope', async () => {
    const query = {
      classSectionId: 'section-1',
      startDate: '2026-08-01',
      endDate: '2026-08-14',
    };
    await expect(controller.attendance(req as never, query)).resolves.toEqual({
      totalStudents: 1,
    });
    expect(reports.attendance).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        userId: 'user-1',
        authorizedRoleRows: req.authorizedRoleRows,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-1'],
        },
      },
      query,
    );
  });

  it('delegates class performance through the same scoped context', async () => {
    const query = { classSectionId: 'section-1', academicYearId: 'year-1' };
    await expect(
      controller.classPerformance(req as never, query),
    ).resolves.toEqual({ totalStudents: 2 });
    expect(reports.classPerformance).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: 'user-1' }),
      query,
    );
  });

  it('fails closed when role-row scope was not attached by RolesGuard', () => {
    expect(() =>
      controller.attendance(
        { user: { sub: 'user-1', tenant_id: TENANT } } as never,
        {
          classSectionId: 'section-1',
          startDate: '2026-08-01',
          endDate: '2026-08-14',
        },
      ),
    ).toThrow(ForbiddenException);
    expect(reports.attendance).not.toHaveBeenCalled();
  });

  it('publishes exact role capabilities, never hierarchy widening', () => {
    expect(
      Reflect.getMetadata(
        'roles',
        ReportDatasetsController.prototype.attendance,
      ),
    ).toEqual(ATTENDANCE_REPORT_ROLES);
    expect(
      Reflect.getMetadata(
        'roles',
        ReportDatasetsController.prototype.classPerformance,
      ),
    ).toEqual(CLASS_PERFORMANCE_REPORT_ROLES);
  });
});

const SECTION = '00000000-0000-4000-8000-0000000000aa';
const SCHOOL = '00000000-0000-4000-8000-0000000000bb';
const ctx = {
  tenantId: TENANT,
  userId: 'user-1',
  authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL }],
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
} as never;
const query = {
  classSectionId: SECTION,
  startDate: '2026-08-01',
  endDate: '2026-08-14',
};
const buildDataset = buildAttendanceReportDataset as jest.Mock;
const resolveSection = resolveAuthorizedReportSection as jest.Mock;

function approvedAnalysis(
  over: Partial<DisclosureAnalysis> = {},
): DisclosureAnalysis {
  return {
    projectionId: ATTENDANCE_STATUS_PROJECTION.projectionId,
    version: 3,
    cohortRef: `class_section:${SECTION}`,
    fields: [...ATTENDANCE_STATUS_PROJECTION.fields],
    joins: [...ATTENDANCE_STATUS_PROJECTION.joins],
    recipientContext: ATTENDANCE_STATUS_PROJECTION.recipientContext,
    repeatedQueryBound: 5,
    minimumCohort: 5,
    authorRef: 'analyst-1',
    reviewerRef: 'reviewer-2',
    outcome: 'APPROVED',
    ...over,
  };
}

function syntheticDataset(learners: number) {
  const studentStats = Array.from({ length: learners }, (_, i) => ({
    studentId: `learner-${i}`,
    studentName: `Learner ${i}`,
    totalDays: 0,
    present: 0,
    absent: 0,
    late: 0,
    rate: '0.0',
  }));
  return {
    totalStudents: learners,
    totalRecords: 123,
    presentCount: 100,
    absentCount: 3,
    lateCount: 20,
    attendanceRate: '81.3',
    studentStats,
    profileMap: { 'profile-0': 'Learner 0' },
  };
}

function ledgerWith(prior: ReadonlySet<string>[]) {
  return {
    priorCohorts: jest.fn().mockResolvedValue(prior),
    record: jest.fn().mockResolvedValue(undefined),
  } satisfies ReportDisclosureQueryLedger;
}

async function denialReason(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    const body = (error as DomainException).getResponse() as {
      code: string;
      details: { reason: string };
    };
    expect(body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect((error as DomainException).getStatus()).toBe(404);
    return body.details.reason;
  }
  throw new Error('expected the anonymized projection to be denied');
}

function service(
  analysis: DisclosureAnalysis | null | undefined,
  ledger?: ReportDisclosureQueryLedger,
) {
  const source =
    analysis === undefined
      ? undefined
      : { find: jest.fn().mockResolvedValue(analysis) };
  return {
    source,
    svc: new ReportDatasetsService({} as never, source, ledger),
  };
}

describe('FR-009 anonymized label requires an independently reviewed disclosure analysis', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resolveSection.mockResolvedValue({
      classId: 'class-1',
      organizationId: SCHOOL,
    });
    buildDataset.mockResolvedValue(syntheticDataset(12));
  });

  it('FR-009 denies by default (no reviewed analysis store) before any learner read', async () => {
    const { svc } = service(undefined);
    await expect(
      denialReason(svc.anonymizedAttendance(ctx, query)),
    ).resolves.toBe('DISCLOSURE.ANALYSIS.MISSING');
    expect(buildDataset).not.toHaveBeenCalled();
  });

  it('FR-009 looks up the analysis under the server-derived tenant, school and recipient', async () => {
    const { svc, source } = service(null);
    await denialReason(svc.anonymizedAttendance(ctx, query));
    expect(resolveSection).toHaveBeenCalledWith({}, ctx, SECTION);
    expect(source!.find).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL, recipientUserId: 'user-1' },
      ATTENDANCE_STATUS_PROJECTION.projectionId,
    );
  });

  it.each([
    [{ reviewerRef: null }, 'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT'],
    [{ reviewerRef: 'analyst-1' }, 'DISCLOSURE.ANALYSIS.NOT_INDEPENDENT'],
    [{ outcome: 'PENDING' as const }, 'DISCLOSURE.ANALYSIS.NOT_APPROVED'],
    [{ fields: ['other_field'] }, 'DISCLOSURE.SCOPE.NOT_ANALYSED'],
    [{ joins: [] }, 'DISCLOSURE.SCOPE.NOT_ANALYSED'],
    [{ cohortRef: 'class_section:other' }, 'DISCLOSURE.SCOPE.NOT_ANALYSED'],
    [{ recipientContext: 'public' }, 'DISCLOSURE.SCOPE.NOT_ANALYSED'],
    [{ projectionId: 'other.projection' }, 'DISCLOSURE.ANALYSIS.MISSING'],
  ])(
    'FR-009 refuses an analysis %o with %s and reads no learner data',
    async (over, reason) => {
      const { svc } = service(
        approvedAnalysis(over as Partial<DisclosureAnalysis>),
        ledgerWith([]),
      );
      await expect(
        denialReason(svc.anonymizedAttendance(ctx, query)),
      ).resolves.toBe(reason as string);
      expect(buildDataset).not.toHaveBeenCalled();
    },
  );

  it('FR-009 stays disabled without a recipient query ledger even when approved', async () => {
    const { svc } = service(approvedAnalysis());
    await expect(
      denialReason(svc.anonymizedAttendance(ctx, query)),
    ).resolves.toBe('DISCLOSURE.LEDGER.UNAVAILABLE');
  });

  it('FR-009 keeps the identified staff datasets free of any anonymized label', async () => {
    const { svc } = service(undefined);
    await svc.attendance(ctx, query);
    expect(buildDataset).toHaveBeenCalledWith({}, ctx, query);
    const out = await buildDataset.mock.results[0].value;
    expect(out).not.toHaveProperty('label');
  });

  it('FR-009 publishes the anonymized route under the exact attendance roles', async () => {
    expect(
      Reflect.getMetadata(
        'roles',
        ReportDatasetsController.prototype.anonymizedAttendance,
      ),
    ).toEqual(ATTENDANCE_REPORT_ROLES);
    const reports = { anonymizedAttendance: jest.fn().mockResolvedValue({}) };
    const controller = new ReportDatasetsController(reports as never);
    await controller.anonymizedAttendance(req as never, query);
    expect(reports.anonymizedAttendance).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: 'user-1' }),
      query,
    );
  });
});

describe('US-83.6 linkage and adjacent-cohort differencing cannot re-identify a learner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resolveSection.mockResolvedValue({
      classId: 'class-1',
      organizationId: SCHOOL,
    });
    buildDataset.mockResolvedValue(syntheticDataset(12));
  });

  it('US-83.6 the approved projection succeeds with consistent suppression and exact denominator', async () => {
    const ledger = ledgerWith([]);
    const { svc } = service(approvedAnalysis(), ledger);
    const out = await svc.anonymizedAttendance(ctx, query);
    expect(out).toEqual({
      label: 'ANONYMIZED',
      projectionId: ATTENDANCE_STATUS_PROJECTION.projectionId,
      analysisVersion: 3,
      minimumCohort: 5,
      cohortSize: 12,
      denominator: 123,
      cells: [
        { key: 'present', count: 100, suppressed: false },
        { key: 'absent', count: null, suppressed: true },
        // complementary suppression: absent = total - visible is blocked
        { key: 'late', count: null, suppressed: true },
        { key: 'other', count: 0, suppressed: false },
      ],
    });
    const serialized = JSON.stringify(out);
    expect(serialized).not.toMatch(/learner-|Learner|profile-/);
    expect(ledger.record).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL, recipientUserId: 'user-1' },
      ATTENDANCE_STATUS_PROJECTION.projectionId,
      `class_section:${SECTION}`,
      new Set(Array.from({ length: 12 }, (_, i) => `learner-${i}`)),
    );
  });

  it('US-83.6 denies an adjacent cohort that differs by fewer than the minimum', async () => {
    const prior = new Set(Array.from({ length: 13 }, (_, i) => `learner-${i}`));
    const ledger = ledgerWith([prior]);
    const { svc } = service(approvedAnalysis(), ledger);
    await expect(
      denialReason(svc.anonymizedAttendance(ctx, query)),
    ).resolves.toBe('DISCLOSURE.DIFFERENCING.DENIED');
    expect(ledger.record).not.toHaveBeenCalled();
  });

  it('US-83.6 allows a re-run of the identical cohort within the query bound', async () => {
    const same = new Set(Array.from({ length: 12 }, (_, i) => `learner-${i}`));
    const { svc } = service(approvedAnalysis(), ledgerWith([same]));
    await expect(svc.anonymizedAttendance(ctx, query)).resolves.toMatchObject({
      label: 'ANONYMIZED',
    });
  });

  it('US-83.6 denies once repeated overlapping queries reach the analysed bound', async () => {
    const same = new Set(Array.from({ length: 12 }, (_, i) => `learner-${i}`));
    const ledger = ledgerWith([same, same]);
    const { svc } = service(
      approvedAnalysis({ repeatedQueryBound: 2 }),
      ledger,
    );
    await expect(
      denialReason(svc.anonymizedAttendance(ctx, query)),
    ).resolves.toBe('DISCLOSURE.QUERY_BOUND.EXCEEDED');
    expect(ledger.record).not.toHaveBeenCalled();
  });

  it('US-83.6 denies a cohort smaller than the analysed minimum', async () => {
    buildDataset.mockResolvedValue(syntheticDataset(4));
    const { svc } = service(approvedAnalysis(), ledgerWith([]));
    await expect(
      denialReason(svc.anonymizedAttendance(ctx, query)),
    ).resolves.toBe('DISCLOSURE.COHORT.TOO_SMALL');
  });
});
