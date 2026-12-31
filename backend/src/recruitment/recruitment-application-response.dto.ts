import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { CHECK_BASES, CHECK_KINDS } from './recruitment-check.dto';

const APPLICATION_STATUSES = ['submitted', 'corrected', 'withdrawn'];
const DISPUTE_STATES = ['none', 'open', 'upheld', 'resolved_allowed'];

/** One application version (projectApplication). */
export class RecruitmentApplicationViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({ minimum: 1 })
  requisition_revision!: number;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The submitted application fields, as stored (JSON).',
  })
  fields!: Prisma.JsonValue;

  @ApiProperty()
  duplicate_review_flag!: boolean;

  @ApiProperty({ enum: APPLICATION_STATUSES })
  status!: string;

  @ApiProperty({ format: 'date-time' })
  submitted_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;
}

/** A check a reviewer packet cites (identity and kind only). */
export class RecruitmentApplicationPacketCheckDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: CHECK_KINDS })
  kind!: string;
}

/** The minimised reviewer packet of an application (FR-011). */
export class RecruitmentApplicationPacketDto {
  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: APPLICATION_STATUSES })
  status!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({ minimum: 1 })
  requisition_revision!: number;

  @ApiProperty({ type: Number, nullable: true })
  criteria_revision!: number | null;

  @ApiProperty()
  duplicate_review_flag!: boolean;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Only allowlisted, non-protected application fields (FR-011, SC-002).',
  })
  fields!: Record<string, unknown>;

  @ApiProperty({ type: [RecruitmentApplicationPacketCheckDto] })
  checks!: RecruitmentApplicationPacketCheckDto[];

  @ApiProperty({
    minimum: 0,
    description:
      'Checks excluded from decision evidence (for example disputed).',
  })
  excluded_check_count!: number;

  @ApiProperty()
  evidence_digest!: string;
}

/** Completeness of an application version against the published policy. */
export class RecruitmentApplicationCompletenessDto {
  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ minimum: 1 })
  policy_version_no!: number;

  @ApiProperty({ type: [String] })
  required_fields!: string[];

  @ApiProperty({ type: [String] })
  missing!: string[];

  @ApiProperty()
  complete!: boolean;
}

/** One recorded appeal or correction; the original decision is retained. */
export class RecruitmentAppealViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ format: 'uuid' })
  decision_id!: string;

  @ApiProperty({ enum: ['appeal', 'correction'] })
  kind!: string;

  @ApiProperty()
  statement!: string;

  @ApiProperty({ enum: [true] })
  original_retained!: true;

  @ApiProperty()
  original_evidence_digest!: string;

  @ApiProperty()
  original_outcome!: string;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

/** One keyset page of appeals; `has_more` declares completeness. */
export class RecruitmentAppealPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentAppealViewDto] })
  data!: RecruitmentAppealViewDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}

/** One recorded assessment scorecard. */
export class RecruitmentAssessmentViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ minimum: 1 })
  criterion_version!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: 'Score per essential criterion, as stored (JSON).',
  })
  scores!: Prisma.JsonValue;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

/** Reference to a recorded accommodation; it carries no accommodation detail. */
export class RecruitmentAccommodationReferenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

/** One background, reference or safeguarding check (restricted audience). */
export class RecruitmentCheckViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: CHECK_KINDS })
  kind!: string;

  @ApiProperty({ enum: CHECK_BASES })
  basis!: string;

  @ApiProperty()
  source_ref!: string;

  @ApiProperty()
  verified_source!: boolean;

  @ApiProperty()
  relevance_note!: string;

  @ApiProperty({ enum: DISPUTE_STATES })
  dispute_state!: string;

  @ApiProperty({ enum: ['restricted'] })
  audience!: string;

  @ApiProperty()
  usable_for_decision!: boolean;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

/** One keyset page of checks; `has_more` declares completeness. */
export class RecruitmentCheckPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentCheckViewDto] })
  data!: RecruitmentCheckViewDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}

/** One recorded hiring decision. */
export class RecruitmentDecisionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ minimum: 1 })
  application_version!: number;

  @ApiProperty({ minimum: 1 })
  criteria_revision!: number;

  @ApiProperty()
  evidence_digest!: string;

  @ApiProperty({ enum: ['proceed', 'decline'] })
  outcome!: string;

  @ApiProperty({
    type: [String],
    description: 'The recorded source-linked reasons (JSON array of strings).',
  })
  reasons!: Prisma.JsonValue;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}
