import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { WorkLeaveLeaveTypeDto } from './work-leave-leave.dto';

/**
 * Response shapes of the work-and-leave commands that had no published schema
 * (INV-CONTRACT-023). Where a helper returns the stored Prisma row, the class
 * lists exactly the scalar columns of its model (a `@db.Date` column is a JS
 * Date at midnight UTC and serializes as a full ISO date-time; a Decimal is an
 * exact string). The per-controller `*.response-shape.spec.ts` proves each set.
 */

const DATE_COLUMN = 'Calendar date column, serialized as midnight UTC';

/** `recordAssessment`: the recorded (or corrected) assessment version. */
export class StaffWorkLeaveAssessmentRecordedDto {
  @ApiProperty({ type: String, format: 'uuid' })
  assessment_id!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_version_id!: string | null;
}

/** The stored `leave_policy_versions` row (`publishLeavePolicy`). */
export class StaffWorkLeavePolicyVersionRowDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  effective_from!: string;
  @ApiProperty({
    type: [WorkLeaveLeaveTypeDto],
    description: 'The published leave types, stored as validated',
  })
  leave_types!: WorkLeaveLeaveTypeDto[];
  @ApiProperty({ type: String })
  source_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  published_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
  @ApiProperty({ type: 'integer', nullable: true })
  draft_revision!: number | null;
}

/** The stored `leave_balance_ledger` row (`recordAccrual`). */
export class StaffWorkLeaveLedgerEntryRowDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String })
  leave_type_code!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;
  @ApiProperty({ type: String })
  entry_type!: string;
  @ApiProperty({ type: String, description: 'Exact decimal days' })
  days!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  leave_request_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  decision_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  created_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** The stored `manual_emergency_leave_records` row (record, and reconcile with its request). */
export class StaffWorkLeaveEmergencyRecordRowDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  start_date!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  end_date!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reconciled_request_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** One typed evidence reference of a leave request (no URL). */
export class StaffWorkLeaveEvidenceRefDto {
  @ApiProperty({ type: String })
  category!: string;
  @ApiProperty({ type: String })
  evidence_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/** `readLeaveEvidence`. */
export class StaffWorkLeaveEvidenceResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  leave_request_id!: string;
  @ApiProperty({ type: [StaffWorkLeaveEvidenceRefDto] })
  evidence!: StaffWorkLeaveEvidenceRefDto[];
}

/** The stored `employment_relationships` row (`recordRelationship`). */
export class StaffWorkLeaveRelationshipRowDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String })
  contract_evidence_kind!: string;
  @ApiProperty({ type: String })
  contract_evidence_ref!: string;
  @ApiProperty({ type: String, format: 'date-time', description: DATE_COLUMN })
  starts_on!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: DATE_COLUMN,
    nullable: true,
  })
  ends_on!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  request_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

/**
 * `approveTimesheet` / `correctTimesheet`: the new version, or on an intent
 * replay the stored version without `corrects_version_id`.
 */
export class StaffWorkLeaveTimesheetDecisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: 'integer' })
  version!: number;
  @ApiProperty({ type: String })
  state!: string;
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Absent on an idempotent replay',
  })
  corrects_version_id?: string;
}

/** The stored `payroll_time_inputs` row (`admitPayrollTimeInput`). */
export class StaffWorkLeavePayrollTimeInputRowDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  staff_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  cohort_id!: string;
  @ApiProperty({ type: String })
  source_kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  source_timesheet_version_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  source_leave_decision_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  adjusts_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' })
  admitted_by!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  intent_id!: string;
  @ApiProperty({ type: String })
  request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
