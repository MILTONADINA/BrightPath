import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { CreateSubmissionDto } from '../../dto/create-submission.dto';
import { GradeSubmissionDto } from '../../dto/grade-submission.dto';
import { ReturnSubmissionDto } from '../../dto/return-submission.dto';

/**
 * Feature 64 legacy cutover DTOs (Rollout: expand -> dual-write -> backfill -> read cutover ->
 * contract). The legacy routes keep their old body fields for read compatibility but now carry
 * the durable intent of the one attempt/result service (FR-006, FR-009, FR-014).
 */

/** POST /assignments/:id/submit (deprecated) delegated to the one attempt service. */
export class LmsAssignmentJourneyLegacySubmitDto extends CreateSubmissionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent id; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;
}

/** POST /assignments/submissions/:id/grade (deprecated): creates a superseding result version. */
export class LmsAssignmentJourneyLegacyGradeDto extends GradeSubmissionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent id; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 0,
    description: 'Latest result version the grader saw (0 when none)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  base_result_version!: number;
}

/** PATCH /assignments/submissions/:id/return (deprecated): a RETURN version, never an overwrite. */
export class LmsAssignmentJourneyLegacyReturnDto extends ReturnSubmissionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client intent id; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 1,
    description: 'Result version being returned (must be the latest)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  base_result_version!: number;
}

export const LMS_JOURNEY_LEGACY_ATTEMPT_STATES = [
  'COMMITTED',
  'REJECTED',
  'PENDING',
  'CONFLICTED',
  'INDETERMINATE',
] as const;

/** 2xx body of both deprecated submit routes: the attempt outcome plus the lateness projection. */
export class LmsAssignmentJourneyLegacyAttemptResponseDto {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  attemptId!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  attemptNo!: number | null;

  @ApiProperty({ enum: LMS_JOURNEY_LEGACY_ATTEMPT_STATES })
  state!: (typeof LMS_JOURNEY_LEGACY_ATTEMPT_STATES)[number];

  @ApiProperty({ description: 'True only for a COMMITTED attempt' })
  submitted!: boolean;

  @ApiProperty({
    nullable: true,
    type: String,
    enum: ['ON_TIME', 'LATE', 'WITHIN_EXTENSION', 'REVIEW_REQUIRED'],
  })
  lateness!: string | null;

  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  receiptAt!: string | null;

  @ApiProperty({
    enum: ['NONE', 'REVIEW_REQUIRED'],
    description:
      'REVIEW_REQUIRED when the work is late and no approved assessment policy exists',
  })
  review!: 'NONE' | 'REVIEW_REQUIRED';

  @ApiProperty({
    enum: ['none'],
    description: 'LB-07-VALUES: late/missing treatment is none',
  })
  lateTreatment!: 'none';
}

/** 2xx body of the deprecated grade/return routes: the new superseding result version. */
export class LmsAssignmentJourneyLegacyResultResponseDto {
  @ApiProperty({ format: 'uuid' })
  resultId!: string;

  @ApiProperty({ minimum: 1 })
  resultVersion!: number;

  @ApiProperty({ enum: ['DRAFT', 'RETURNED', 'PUBLISHED'] })
  state!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  submissionId?: string | null;
}
