import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

export const RECRUITMENT_INBOX_APPLICATION_STATUSES = [
  'submitted',
  'corrected',
  'withdrawn',
] as const;

/** Lists the applications of one requisition in submission order (US-32.2). The order is not a rank. */
export class RecruitmentApplicationInboxQueryDto extends RecruitmentPageQueryDto {
  @ApiPropertyOptional({ enum: RECRUITMENT_INBOX_APPLICATION_STATUSES })
  @IsOptional()
  @IsIn(RECRUITMENT_INBOX_APPLICATION_STATUSES)
  status?: (typeof RECRUITMENT_INBOX_APPLICATION_STATUSES)[number];
}

/**
 * Factual completeness of one application against the published policy's
 * required fields. It names missing fields only; it is never a score, rank,
 * recommendation or fit judgement (FR-015).
 */
export class RecruitmentApplicationInboxCompletenessDto {
  @ApiProperty({ minimum: 1 })
  policy_version_no!: number;

  @ApiProperty({ type: [String] })
  required_fields!: string[];

  @ApiProperty({ type: [String] })
  missing!: string[];

  @ApiProperty({ description: 'True when no required field is missing.' })
  complete!: boolean;
}

/**
 * One inbox row. It carries the applicant's name as written and factual state
 * only: no contact data, no score, rank, recommendation or fit field. The full
 * permitted packet is a separate, audited read.
 */
export class RecruitmentApplicationInboxItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({
    minimum: 1,
    description: 'The requisition revision the application was made against.',
  })
  requisition_revision!: number;

  @ApiProperty({
    description:
      'True when the requisition has been edited since this application was made.',
  })
  requisition_revision_changed!: boolean;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ enum: RECRUITMENT_INBOX_APPLICATION_STATUSES })
  status!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'The name as the applicant wrote it.',
  })
  full_name!: string | null;

  @ApiProperty({
    description:
      'A possible duplicate for a human to look at; applicants are never merged.',
  })
  duplicate_review_flag!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  submitted_at!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;

  @ApiPropertyOptional({
    type: RecruitmentApplicationInboxCompletenessDto,
    nullable: true,
    description: 'Null when no recruitment policy is published for the school.',
  })
  completeness!: RecruitmentApplicationInboxCompletenessDto | null;
}

/** One keyset page of the inbox; `has_more` declares completeness of the list. */
export class RecruitmentApplicationInboxPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ format: 'uuid' })
  requisition_id!: string;

  @ApiProperty({ minimum: 1 })
  requisition_revision!: number;

  @ApiProperty({ type: [RecruitmentApplicationInboxItemDto] })
  data!: RecruitmentApplicationInboxItemDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
