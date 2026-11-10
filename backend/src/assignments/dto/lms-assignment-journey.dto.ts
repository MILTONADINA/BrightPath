import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Feature 64 (BPB-LMS-ASSIGNMENT-JOURNEY) request DTOs. No DTO carries a recipient list,
 * a learner identity or a file URL: the audience is server-derived (FR-001), the learner is
 * the verified principal (FR-013) and attachments are opaque file ids only (FR-007).
 */

/** Cursor page query shared by every journey list (FR-014: at most 100 per page). */
export class LmsAssignmentJourneyPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Opaque cursor: last id of the previous page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/** POST /assignments/:id/publications (FR-001, FR-002). */
export class LmsAssignmentJourneyPublishDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent id; a retry reuses it' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 0,
    description: 'Latest published version number the caller has seen (0 when never published)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  version!: number;
}

/** POST /assignments/:id/attempts (FR-005, FR-006, FR-007, FR-011). */
export class LmsAssignmentJourneySubmitAttemptDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ maxLength: 20000 })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  text?: string;

  @ApiPropertyOptional({ maxLength: 2048, description: 'https link to the work' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(/^https:\/\/\S+$/)
  linkUrl?: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  fileIds?: string[];

  @ApiPropertyOptional({
    description:
      'Instant the client started the transfer; only routes late work to review, never makes it on time',
  })
  @IsOptional()
  @IsDateString()
  transferStartedAt?: string;
}

/** POST /assignments/:id/extensions (FR-011, FR-014, US-64.4). */
export class LmsAssignmentJourneyExtensionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Opaque learner reference in this school' })
  @IsUUID()
  studentRef!: string;

  @ApiProperty({ description: 'New due instant (ISO 8601 with offset)' })
  @IsDateString()
  dueInstant!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{1,63}$/)
  reasonCode!: string;
}

export const LMS_JOURNEY_RESULT_ACTIONS = ['SAVE', 'RETURN', 'PUBLISH'] as const;
export type LmsJourneyResultAction = (typeof LMS_JOURNEY_RESULT_ACTIONS)[number];

/** POST /assignments/submissions/:attemptId/results (FR-008, FR-009). */
export class LmsAssignmentJourneyRecordResultDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: '17.50', description: 'Exact decimal string, at most 2 places' })
  @IsString()
  @Matches(/^\d{1,4}(\.\d{1,2})?$/)
  score!: string;

  @ApiPropertyOptional({ maxLength: 10000 })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  feedback?: string;

  @ApiProperty({ enum: LMS_JOURNEY_RESULT_ACTIONS })
  @IsIn(LMS_JOURNEY_RESULT_ACTIONS)
  action!: LmsJourneyResultAction;

  @ApiProperty({ minimum: 0, description: 'Latest result version the grader saw (0 when none)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  baseResultVersion!: number;
}

export const LMS_JOURNEY_REVIEW_OUTCOMES = [
  'ACCEPT',
  'ACCEPT_WITH_EXTENSION',
  'APPLY_POLICY',
  'REFER',
] as const;
export type LmsJourneyReviewOutcome = (typeof LMS_JOURNEY_REVIEW_OUTCOMES)[number];

/** POST /assignments/lateness/:attemptId/review (FR-012, US-64.4). */
export class LmsAssignmentJourneyLatenessReviewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: LMS_JOURNEY_REVIEW_OUTCOMES })
  @IsIn(LMS_JOURNEY_REVIEW_OUTCOMES)
  outcome!: LmsJourneyReviewOutcome;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{1,63}$/)
  reasonCode!: string;

  @ApiProperty({ minimum: 1, description: 'Lateness fact version under review' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  factVersion!: number;
}
