import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the assignment-model routes (attempts, audit reads, lateness,
 * consequences, extensions). Each mirrors its view helper field for field; decimals
 * are exact strings and instants are ISO-8601 strings.
 */

export class LmsAssignmentPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

/** One retained attempt version (LmsAttemptVersionView). */
export class LmsAssignmentAttemptVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) attempt_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({
    enum: ['draft', 'submitted', 'withdrawn', 'superseded', 'corrected'],
  })
  state!: string;
  @ApiProperty({ type: String, enum: ['file', 'text', 'link'], nullable: true })
  payload_type!: string | null;
  @ApiProperty({ type: String, nullable: true }) text_content!: string | null;
  @ApiProperty({ type: String, nullable: true }) link_url!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  file_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LmsAssignmentAttemptVersionPageDto {
  @ApiProperty({ type: [LmsAssignmentAttemptVersionViewDto] })
  data!: LmsAssignmentAttemptVersionViewDto[];
  @ApiProperty({ type: LmsAssignmentPageMetaDto })
  meta!: LmsAssignmentPageMetaDto;
}

/** One lateness fact (LmsLatenessView): facts only, never a consequence. */
export class LmsAssignmentLatenessViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) receipt_id!: string;
  @ApiProperty() policy_version!: number;
  @ApiProperty({ format: 'date-time' }) deadline_instant!: string;
  @ApiProperty() extension_version!: number;
  @ApiProperty() is_late!: boolean;
  @ApiProperty() late_by_seconds!: number;
  @ApiProperty({ format: 'date-time' }) derived_at!: string;
}

export class LmsAssignmentLatenessPageDto {
  @ApiProperty({ type: [LmsAssignmentLatenessViewDto] })
  data!: LmsAssignmentLatenessViewDto[];
  @ApiProperty({ type: LmsAssignmentPageMetaDto })
  meta!: LmsAssignmentPageMetaDto;
}

/** A recorded late-work consequence decision (LmsConsequenceView). */
export class LmsAssignmentConsequenceViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) lateness_fact_id!: string;
  @ApiProperty({ enum: ['none', 'deduction'] }) decision!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  deduction_points!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'date-time' }) decided_at!: string;
}

/** The attempt header (LmsAttemptView). */
export class LmsAssignmentAttemptViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) assignment_id!: string;
  @ApiProperty() attempt_no!: number;
  @ApiProperty() state!: string;
  @ApiProperty() current_version_no!: number;
  @ApiProperty() assignment_version!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() policy_version!: number;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

/** The authoritative server receipt of a submission (LmsReceiptView). */
export class LmsAssignmentReceiptViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) attempt_version_id!: string;
  @ApiProperty({ format: 'date-time' }) received_at!: string;
  @ApiProperty() local_value!: string;
  @ApiProperty() tz_name!: string;
  @ApiProperty() tz_calendar_version!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  client_captured_at!: string | null;
  @ApiProperty() policy_version!: number;
  @ApiProperty() assignment_version!: number;
}

/** Attempt create, submit and withdraw result (LmsSubmitView). */
export class LmsAssignmentSubmitViewDto {
  @ApiProperty({ type: LmsAssignmentAttemptViewDto })
  attempt!: LmsAssignmentAttemptViewDto;
  @ApiProperty({ type: LmsAssignmentAttemptVersionViewDto })
  version!: LmsAssignmentAttemptVersionViewDto;
  @ApiProperty({ type: LmsAssignmentReceiptViewDto, nullable: true })
  receipt!: LmsAssignmentReceiptViewDto | null;
  @ApiProperty({ type: LmsAssignmentLatenessViewDto, nullable: true })
  lateness!: LmsAssignmentLatenessViewDto | null;
}

/** The assignment row as the model routes return it (LmsAssignmentView). */
export class LmsAssignmentRecordViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_offering_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  subject_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_id!: string | null;
  @ApiProperty() title!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ type: String, nullable: true }) instructions!: string | null;
  @ApiProperty() max_score!: number;
  @ApiProperty({ type: String, nullable: true }) due_date!: string | null;
  @ApiProperty() allow_late_submission!: boolean;
  @ApiProperty({ type: Number, nullable: true })
  late_penalty_percent!: number | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty() is_published!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty() anchor_kind!: string;
  @ApiProperty() assignment_version!: number;
  @ApiProperty() lifecycle_state!: string;
  @ApiProperty({ type: Number, nullable: true }) policy_version!: number | null;
  @ApiProperty({ type: String, nullable: true })
  submission_format!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

/** One immutable assignment policy version (LmsPolicyVersionView). */
export class LmsAssignmentPolicyVersionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) assignment_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['publish', 'extension', 'correction'] }) kind!: string;
  @ApiProperty({ type: Number, nullable: true })
  supersedes_version!: number | null;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ description: 'Exact decimal string' }) max_score!: string;
  @ApiProperty() score_unit!: string;
  @ApiProperty() score_precision!: number;
  @ApiProperty() due_local!: string;
  @ApiProperty({ format: 'date-time' }) due_instant!: string;
  @ApiProperty() tz_name!: string;
  @ApiProperty() tz_calendar_version!: string;
  @ApiProperty({ type: String, nullable: true }) component_ref!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string',
  })
  component_weight!: string | null;
  @ApiProperty({
    enum: ['text_entry', 'external_link', 'file_upload', 'online_quiz'],
  })
  submission_format!: string;
  @ApiProperty({ type: Number, nullable: true })
  text_max_chars!: number | null;
  @ApiProperty() attempts_allowed!: number;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'File policy JSON',
  })
  file_policy!: unknown;
  @ApiProperty() accommodation_rule_ref!: string;
  @ApiProperty() extension_rule_ref!: string;
  @ApiProperty() lateness_rule_ref!: string;
  @ApiProperty() correction_rule_ref!: string;
  @ApiProperty() appeal_rule_ref!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** The assignment and the policy version a publish or extension produced. */
export class LmsAssignmentPublishViewDto {
  @ApiProperty({ type: LmsAssignmentRecordViewDto })
  assignment!: LmsAssignmentRecordViewDto;
  @ApiProperty({ type: LmsAssignmentPolicyVersionViewDto })
  policy!: LmsAssignmentPolicyVersionViewDto;
}
