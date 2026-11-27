import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY staff moderation reads (FR-001, US-47.1; spec
 * "Screen Requirements: Jobs moderation queue"). The global ValidationPipe
 * runs with `forbidNonWhitelisted`, so an unknown query field is a 400.
 * No response here carries a CV, application data or an application status,
 * and a reporter is shown only as a per-posting pseudonym.
 */

/** States a moderator can still act on: PENDING, or APPROVED (may be WITHDRAWN). */
export const ALUMNI_JOB_QUEUE_STATES = ['PENDING', 'APPROVED'] as const;
export type AlumniJobQueueState = (typeof ALUMNI_JOB_QUEUE_STATES)[number];

class AlumniJobModerationPageQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school (ADR-006) the moderator acts in',
  })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id of the previous page)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AlumniJobModerationQueueQueryDto extends AlumniJobModerationPageQueryDto {
  @ApiPropertyOptional({ enum: ALUMNI_JOB_QUEUE_STATES, default: 'PENDING' })
  @IsOptional()
  @IsIn(ALUMNI_JOB_QUEUE_STATES)
  state?: AlumniJobQueueState;
}

export class AlumniJobReportsQueryDto extends AlumniJobModerationPageQueryDto {}

export class AlumniJobQueueDestinationDto {
  @ApiProperty({
    description: 'Result recorded on the posting (VALID or DENIED)',
  })
  result!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Validated host' })
  host!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Validated scheme',
  })
  scheme!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Refusal reason, if any',
  })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  validated_at!: string | null;
}

export class AlumniJobQueueAudienceDto {
  @ApiProperty({ type: [Number], description: 'Graduation-year audiences' })
  graduation_years!: number[];

  @ApiProperty({
    description: 'Number of programme audiences (ids are not exposed)',
  })
  programme_count!: number;
}

export class AlumniJobQueueDecisionDto {
  @ApiProperty({ description: 'APPROVED, REJECTED or WITHDRAWN' })
  decision!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({
    description: 'Posting version the decision was recorded against',
  })
  posting_version!: number;

  @ApiProperty({ format: 'date-time' })
  decided_at!: string;
}

export class AlumniJobQueueItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  company!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ description: 'Poster verification status' })
  poster_verified!: boolean;

  @ApiProperty({
    description:
      'True when the moderator posted it (self-moderation is refused)',
  })
  is_own_posting!: boolean;

  @ApiProperty({ type: AlumniJobQueueDestinationDto })
  destination!: AlumniJobQueueDestinationDto;

  @ApiProperty({ type: AlumniJobQueueAudienceDto })
  audience!: AlumniJobQueueAudienceDto;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty({ description: 'PENDING or APPROVED' })
  moderation_state!: string;

  @ApiProperty({ description: 'Version for the compare-and-set decision' })
  version!: number;

  @ApiProperty({ type: AlumniJobQueueDecisionDto, nullable: true })
  latest_decision!: AlumniJobQueueDecisionDto | null;

  @ApiProperty({ description: 'Number of append-only abuse reports' })
  report_count!: number;
}

export class AlumniJobModerationQueuePageDto {
  @ApiProperty({ type: [AlumniJobQueueItemDto] })
  items!: AlumniJobQueueItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AlumniJobReportItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  posting_id!: string;

  @ApiProperty({
    description:
      'Per-posting reporter pseudonym; not linkable to a person or across postings',
  })
  reporter_ref!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  reported_at!: string;
}

export class AlumniJobReportsPageDto {
  @ApiProperty({ type: [AlumniJobReportItemDto] })
  items!: AlumniJobReportItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
