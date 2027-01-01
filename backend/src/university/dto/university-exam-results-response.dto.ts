import { ApiExtraModels, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import {
  REPORT_KINDS,
  type ReportKind,
} from '../university-exam-report.helper';

/**
 * Response shapes of the university examination routes (INV-CONTRACT-023).
 * Marks, approvals, result versions and decisions, grading and report policies,
 * and the report envelope.
 * Classes named "Whole `model` row" mirror every column of that Prisma model
 * (the service returns the row Prisma creates or reads, without a select);
 * the per-controller `*.response-shape.spec.ts` proves each property set
 * against a row built from `backend/prisma/schema.prisma`.
 */

/** Whole `university_exam_result_versions` row. */
export class UniversityExamResultVersionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  result_version!: number;
  @ApiProperty({ type: String, format: 'uuid' })
  mark_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  correction_reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  transcript_source_ref!: string | null;
  @ApiProperty({ type: String, nullable: true })
  gpa_source_ref!: string | null;
  @ApiProperty({ type: String })
  published_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_result_decisions` row. */
export class UniversityExamResultDecisionView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  result_version_id!: string;
  @ApiProperty({ type: String })
  decision_kind!: string;
  @ApiProperty({ type: String })
  reason!: string;
  @ApiProperty({ type: String })
  notice_ref!: string;
  @ApiProperty({ type: String })
  appeal_status!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_mark_entries` row. */
export class UniversityExamMarkEntryView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  registration_id!: string;
  @ApiProperty({ type: 'integer' })
  mark_version!: number;
  @ApiProperty({ type: String, format: 'uuid' })
  script_pseudonym!: string;
  @ApiProperty({
    type: String,
    description: 'Decimal column, sent as a decimal string',
  })
  mark!: string;
  @ApiProperty({ type: String })
  grader_user_id!: string;
  @ApiProperty({ type: String })
  rubric_ref!: string;
  @ApiProperty({ type: String })
  examined_version_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_result_approvals` row. */
export class UniversityExamResultApprovalView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  mark_id!: string;
  @ApiProperty({ type: String })
  approval_kind!: string;
  @ApiProperty({ type: String })
  actor_user_id!: string;
  @ApiProperty({ type: String })
  conflict_check!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_grading_policies` row. */
export class UniversityExamGradingPolicyView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: Boolean })
  moderation_required!: boolean;
  @ApiProperty({ type: Boolean })
  board_approval_required!: boolean;
  @ApiProperty({ type: Boolean })
  separation_required!: boolean;
  @ApiProperty({ type: String, nullable: true })
  pass_mark!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  configured_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** Whole `university_exam_report_policies` row. */
export class UniversityExamReportPolicyView {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: 'integer' })
  policy_version!: number;
  @ApiProperty({ type: 'integer' })
  min_cohort_size!: number;
  @ApiProperty({ type: String })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `suppressCell` (university-exam-report.helper.ts): a count hidden below the cohort floor. */
export class UniversityExamSuppressibleCellView {
  @ApiProperty({ type: 'integer', nullable: true })
  value!: number | null;
  @ApiProperty({ type: Boolean })
  suppressed!: boolean;
}

/** `registration` report row (`registrationReport`). */
export class UniversityExamRegistrationReportRow {
  @ApiProperty({ type: String })
  status!: string;
  @ApiProperty({ type: UniversityExamSuppressibleCellView })
  count!: UniversityExamSuppressibleCellView;
}

/** `venue-utilisation` report row (`venueUtilisationReport`). */
export class UniversityExamVenueUtilisationReportRow {
  @ApiProperty({ type: String, format: 'uuid' })
  slot_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  venue_id!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  capacity!: number | null;
  @ApiProperty({ type: UniversityExamSuppressibleCellView })
  seats_reserved!: UniversityExamSuppressibleCellView;
}

/** `sitting-attendance` report row (`sittingAttendanceReport`). */
export class UniversityExamSittingAttendanceReportRow {
  @ApiProperty({ type: String })
  attendance_status!: string;
  @ApiProperty({ type: UniversityExamSuppressibleCellView })
  count!: UniversityExamSuppressibleCellView;
}

/** `grading-version` report row (`gradingVersionReport`). */
export class UniversityExamGradingVersionReportRow {
  @ApiProperty({ type: String, enum: ['mark_entry', 'result_version'] })
  source!: 'mark_entry' | 'result_version';
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: UniversityExamSuppressibleCellView })
  count!: UniversityExamSuppressibleCellView;
}

/** `reportEnvelope().scope`. */
export class UniversityExamReportScopeView {
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, enum: ['tenant'] })
  level!: 'tenant';
}

/** `reportEnvelope().source_version`. */
export class UniversityExamReportSourceVersionView {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  watermark!: string | null;
  @ApiProperty({ type: 'integer' })
  suppression_policy_version!: number;
}

/** `reportEnvelope().suppression`. */
export class UniversityExamReportSuppressionView {
  @ApiProperty({ type: 'integer' })
  min_cohort_size!: number;
}

/** `reportEnvelope` (university-exam-report.helper.ts); the row shape follows `report_kind`. */
@ApiExtraModels(
  UniversityExamRegistrationReportRow,
  UniversityExamVenueUtilisationReportRow,
  UniversityExamSittingAttendanceReportRow,
  UniversityExamGradingVersionReportRow,
)
export class UniversityExamReportView {
  @ApiProperty({ type: String, enum: [...REPORT_KINDS] })
  report_kind!: ReportKind;
  @ApiProperty({ type: UniversityExamReportScopeView })
  scope!: UniversityExamReportScopeView;
  @ApiProperty({ type: UniversityExamReportSourceVersionView })
  source_version!: UniversityExamReportSourceVersionView;
  @ApiProperty({ type: 'integer' })
  denominator!: number;
  @ApiProperty({ type: String, enum: ['complete', 'page_only'] })
  completeness!: 'complete' | 'page_only';
  @ApiProperty({ type: UniversityExamReportSuppressionView })
  suppression!: UniversityExamReportSuppressionView;
  @ApiProperty({
    type: 'array',
    description:
      'registration, venue-utilisation, sitting-attendance or grading-version rows, matching report_kind',
    items: {
      oneOf: [
        { $ref: getSchemaPath(UniversityExamRegistrationReportRow) },
        { $ref: getSchemaPath(UniversityExamVenueUtilisationReportRow) },
        { $ref: getSchemaPath(UniversityExamSittingAttendanceReportRow) },
        { $ref: getSchemaPath(UniversityExamGradingVersionReportRow) },
      ],
    },
  })
  rows!: Array<
    | UniversityExamRegistrationReportRow
    | UniversityExamVenueUtilisationReportRow
    | UniversityExamSittingAttendanceReportRow
    | UniversityExamGradingVersionReportRow
  >;
}
