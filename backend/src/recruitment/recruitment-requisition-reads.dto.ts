import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

export const REQUISITION_STATUSES = [
  'draft',
  'published',
  'superseded',
  'closed',
] as const;

/** Lists the requisition versions in scope, newest version first within a requisition (US-32.1). */
export class RecruitmentListRequisitionsQueryDto extends RecruitmentPageQueryDto {
  @ApiPropertyOptional({ enum: REQUISITION_STATUSES })
  @IsOptional()
  @IsIn(REQUISITION_STATUSES)
  status?: (typeof REQUISITION_STATUSES)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only the versions of one requisition.',
  })
  @IsOptional()
  @IsUUID()
  requisition_key?: string;
}

/** One requisition version as the staff list shows it. It carries no applicant data. */
export class RecruitmentRequisitionListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  requisition_key!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({
    minimum: 1,
    description:
      'Draft revision; a review of an earlier revision is stale (FR-009).',
  })
  revision!: number;

  @ApiProperty({ enum: REQUISITION_STATUSES })
  status!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  purpose!: string | null;

  @ApiProperty({ type: [String] })
  essential_criteria!: string[];

  @ApiPropertyOptional({ type: String, nullable: true })
  location!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  terms_ref!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '1200.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_min!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '1500.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  compensation_max!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'ISO 4217 currency code of the range.',
  })
  currency!: string | null;

  @ApiProperty({ type: [String] })
  reviewer_ids!: string[];

  @ApiProperty({ type: [String] })
  conflict_declarations!: string[];

  @ApiProperty({ type: [String] })
  outreach_channels!: string[];

  @ApiProperty({
    type: [String],
    description:
      'Parts still missing for publication; empty when the checklist is complete (FR-007).',
  })
  missing!: string[];

  @ApiProperty({
    description: 'True when no part is missing. It does not publish anything.',
  })
  checklist_complete!: boolean;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  published_by_user_id!: string | null;
}

/** One keyset page of requisition versions; `has_more` declares completeness. */
export class RecruitmentRequisitionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentRequisitionListItemDto] })
  data!: RecruitmentRequisitionListItemDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
