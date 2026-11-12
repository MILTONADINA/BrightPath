import { ApiProperty } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  anonymizationAllowed,
  CohortCell,
  differencingDenied,
  DisclosureAnalysis,
  ProjectionRequest,
  suppressSmallCohorts,
} from '../privacy-rights/disclosure-analysis.helper';
import { AttendanceReportResponseDto } from './dto/report-dataset-response.dto';

/**
 * Feature 83 FR-009 / US-83.6 (BP-BLUEPRINT-0434-DISCLOSURE-001): wiring of
 * the pure disclosure policy into the report-dataset projections.
 *
 * - The identified staff datasets (attendance, class performance) are
 *   role-restricted and never carry an "anonymized" label.
 * - An anonymized projection is served only under an independently reviewed,
 *   APPROVED disclosure analysis that covers its exact cohort, fields, joins
 *   and recipient context, within its repeated-query bound.
 * - Adjacent-cohort differencing against the recipient's earlier releases is
 *   denied; aggregate cells get primary + complementary small-cell
 *   suppression and an exact denominator.
 *
 * No reviewed analysis store or recipient query ledger exists in this
 * release, so the defaults below make every anonymized request answer the
 * single disabled-operation response before any learner data is read.
 */

export const REPORT_DISCLOSURE_ANALYSIS_SOURCE = Symbol(
  'REPORT_DISCLOSURE_ANALYSIS_SOURCE',
);
export const REPORT_DISCLOSURE_QUERY_LEDGER = Symbol(
  'REPORT_DISCLOSURE_QUERY_LEDGER',
);

/** Server-derived scope; every source/ledger read MUST predicate all three. */
export interface ReportDisclosureScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly recipientUserId: string;
}

export interface ReportDisclosureAnalysisSource {
  /** Latest analysis version for the projection inside this tenant+school. */
  find(
    scope: ReportDisclosureScope,
    projectionId: string,
  ): Promise<DisclosureAnalysis | null>;
}

export interface ReportDisclosureQueryLedger {
  /** Cohorts this recipient already received for the projection (bounded). */
  priorCohorts(
    scope: ReportDisclosureScope,
    projectionId: string,
  ): Promise<readonly ReadonlySet<string>[]>;
  record(
    scope: ReportDisclosureScope,
    projectionId: string,
    cohortRef: string,
    members: ReadonlySet<string>,
  ): Promise<void>;
}

/** Deny-by-default: no independently reviewed analysis exists today. */
export const NO_REVIEWED_DISCLOSURE_ANALYSES: ReportDisclosureAnalysisSource =
  { find: async () => null };

export const ATTENDANCE_STATUS_PROJECTION = {
  projectionId: 'analytics.attendance.status-distribution',
  fields: ['attendance_status'],
  joins: [
    'attendance_entries.attendance_records',
    'attendance_entries.students',
    'students.student_enrollments',
  ],
  recipientContext: 'school-staff.attendance-report',
} as const;

export const DISCLOSURE_DENIAL_MESSAGE =
  'This anonymized projection is not available';

function disclosureDenied(reason: string): never {
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    DISCLOSURE_DENIAL_MESSAGE,
    { reason },
  );
}

export function attendanceProjectionRequest(
  classSectionId: string,
  priorOverlappingQueries: number,
): ProjectionRequest {
  return {
    projectionId: ATTENDANCE_STATUS_PROJECTION.projectionId,
    cohortRef: `class_section:${classSectionId}`,
    fields: ATTENDANCE_STATUS_PROJECTION.fields,
    joins: ATTENDANCE_STATUS_PROJECTION.joins,
    recipientContext: ATTENDANCE_STATUS_PROJECTION.recipientContext,
    priorOverlappingQueries,
  };
}

/**
 * Pre-read gate: refuse before any learner data is loaded when the analysis
 * is missing, self-reviewed, unapproved or does not cover the request.
 */
export async function assertAnonymizationAnalysed(
  source: ReportDisclosureAnalysisSource,
  scope: ReportDisclosureScope,
  request: ProjectionRequest,
): Promise<DisclosureAnalysis> {
  const analysis = await source.find(scope, request.projectionId);
  const verdict = anonymizationAllowed(analysis, request);
  if (verdict.label !== 'ANONYMIZED' || !analysis) {
    disclosureDenied(
      verdict.label === 'RESTRICTED'
        ? verdict.code
        : 'DISCLOSURE.ANALYSIS.MISSING',
    );
  }
  return analysis;
}

export class PrivacyAnonymizedReportCellDto {
  @ApiProperty({ example: 'present' })
  key!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    description: 'null when the cell is suppressed',
  })
  count!: number | null;

  @ApiProperty()
  suppressed!: boolean;
}

export class PrivacyAnonymizedReportDto {
  @ApiProperty({ enum: ['ANONYMIZED'] })
  label!: 'ANONYMIZED';

  @ApiProperty()
  projectionId!: string;

  @ApiProperty({ minimum: 1 })
  analysisVersion!: number;

  @ApiProperty({ minimum: 2 })
  minimumCohort!: number;

  @ApiProperty({ minimum: 0, description: 'Exact learner cohort size' })
  cohortSize!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 0,
    description: 'Exact record denominator; null below the minimum cohort',
  })
  denominator!: number | null;

  @ApiProperty({ type: () => [PrivacyAnonymizedReportCellDto] })
  cells!: PrivacyAnonymizedReportCellDto[];
}

function attendanceStatusCells(
  dataset: AttendanceReportResponseDto,
): CohortCell[] {
  const other =
    dataset.totalRecords -
    dataset.presentCount -
    dataset.absentCount -
    dataset.lateCount;
  return [
    { key: 'present', count: dataset.presentCount },
    { key: 'absent', count: dataset.absentCount },
    { key: 'late', count: dataset.lateCount },
    { key: 'other', count: Math.max(0, other) },
  ];
}

/**
 * Post-read projection: re-evaluates the analysis with the recipient's real
 * overlapping-query count, denies sub-minimum cohorts and adjacent-cohort
 * differencing, suppresses small cells, then records the released cohort.
 * Only counts leave this function; names and learner ids never do.
 */
export async function projectAnonymizedAttendance(
  ledger: ReportDisclosureQueryLedger | null,
  analysis: DisclosureAnalysis,
  scope: ReportDisclosureScope,
  classSectionId: string,
  dataset: AttendanceReportResponseDto,
): Promise<PrivacyAnonymizedReportDto> {
  if (!ledger) disclosureDenied('DISCLOSURE.LEDGER.UNAVAILABLE');
  const members: ReadonlySet<string> = new Set(
    dataset.studentStats.map((s) => s.studentId),
  );
  const prior = await ledger.priorCohorts(
    scope,
    ATTENDANCE_STATUS_PROJECTION.projectionId,
  );
  const overlapping = prior.filter((p) =>
    [...members].some((m) => p.has(m)),
  ).length;
  const request = attendanceProjectionRequest(classSectionId, overlapping);
  const verdict = anonymizationAllowed(analysis, request);
  if (verdict.label !== 'ANONYMIZED') disclosureDenied(verdict.code);
  const k = verdict.minimumCohort;
  if (members.size < k) disclosureDenied('DISCLOSURE.COHORT.TOO_SMALL');
  if (differencingDenied(prior, members, k)) {
    disclosureDenied('DISCLOSURE.DIFFERENCING.DENIED');
  }
  const suppressed = suppressSmallCohorts(attendanceStatusCells(dataset), k);
  await ledger.record(
    scope,
    request.projectionId,
    request.cohortRef,
    members,
  );
  return {
    label: 'ANONYMIZED',
    projectionId: request.projectionId,
    analysisVersion: analysis.version,
    minimumCohort: k,
    cohortSize: members.size,
    denominator: suppressed.denominator,
    cells: suppressed.cells,
  };
}
