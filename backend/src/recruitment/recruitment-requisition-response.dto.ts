import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { REQUISITION_STATUSES } from './recruitment-requisition-reads.dto';

/** One requisition version as a write returns it (projectRequisition). */
export class RecruitmentRequisitionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  requisition_key!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ minimum: 1, description: 'Draft revision (FR-009).' })
  revision!: number;

  @ApiProperty({ enum: REQUISITION_STATUSES })
  status!: string;

  @ApiPropertyOptional({ description: 'Omitted when not set.' })
  purpose?: string;

  @ApiPropertyOptional({ type: [String], description: 'Omitted when not set.' })
  essential_criteria?: string[];

  @ApiPropertyOptional({ description: 'Omitted when not set.' })
  location?: string;

  @ApiPropertyOptional({ description: 'Omitted when not set.' })
  terms_ref?: string;

  @ApiPropertyOptional({
    description: 'ISO 4217 currency code of the range; omitted when not set.',
  })
  currency?: string;

  @ApiPropertyOptional({ type: [String], description: 'Omitted when not set.' })
  reviewer_ids?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Omitted when not set.' })
  conflict_declarations?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Omitted when not set.' })
  outreach_channels?: string[];

  @ApiProperty({
    type: String,
    nullable: true,
    example: '1200.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_min!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '1500.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_max!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  published_by_user_id!: string | null;
}

/** The publication checklist of one requisition revision (FR-007). */
export class RecruitmentRequisitionChecklistDto {
  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({ minimum: 1 })
  revision!: number;

  @ApiProperty({ enum: REQUISITION_STATUSES })
  status!: string;

  @ApiProperty({ type: [String] })
  missing!: string[];

  @ApiProperty()
  complete!: boolean;
}

/** Whether a review of an earlier revision is still valid (FR-009). */
export class RecruitmentRequisitionReviewStatusDto {
  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({ minimum: 1 })
  reviewed_revision!: number;

  @ApiProperty({ minimum: 1 })
  current_revision!: number;

  @ApiProperty()
  review_valid!: boolean;

  @ApiProperty({
    type: String,
    enum: ['RECRUITMENT.REQUISITION.STALE_DRAFT'],
    nullable: true,
  })
  refusal!: 'RECRUITMENT.REQUISITION.STALE_DRAFT' | null;
}

/** One recruitment policy version. */
export class RecruitmentPolicyViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty()
  policy_reference!: string;

  @ApiProperty({ enum: ['draft', 'published'] })
  status!: string;

  @ApiProperty({ type: [String] })
  required_application_fields!: string[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by_user_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  created_by_user_id!: string | null;
}

/** Cursor page metadata of the policy list. */
export class RecruitmentPolicyListMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

/** One cursor page of policy versions. */
export class RecruitmentPolicyPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentPolicyViewDto] })
  data!: RecruitmentPolicyViewDto[];

  @ApiProperty({ type: RecruitmentPolicyListMetaDto })
  meta!: RecruitmentPolicyListMetaDto;
}
