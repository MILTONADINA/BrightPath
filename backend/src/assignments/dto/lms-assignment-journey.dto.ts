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

/** GET /assignments/:id/attempts (FR-008, US-64.3): grader attempt list query. */
export class LmsAssignmentJourneyGraderAttemptQueryDto extends LmsAssignmentJourneyPageQueryDto {}

export const LMS_JOURNEY_LATENESS_CLASSIFICATIONS = [
  'ON_TIME',
  'LATE',
  'WITHIN_EXTENSION',
  'REVIEW_REQUIRED',
] as const;

/** One attached file reported as its file-state-port state, never as a submission state. */
export class LmsAssignmentJourneyGraderAttemptFileDto {
  @ApiProperty({ format: 'uuid' })
  fileId!: string;

  @ApiProperty({
    enum: ['RESERVED', 'TRANSFERRED', 'SCANNING', 'QUARANTINED', 'USABLE', 'REJECTED', 'UNKNOWN'],
  })
  state!: string;
}

/** Minimum learner fields only: an opaque school-scoped reference and a display name. */
export class LmsAssignmentJourneyGraderLearnerDto {
  @ApiProperty({ format: 'uuid', description: 'Opaque learner reference in this school' })
  studentRef!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Preferred or given plus family name' })
  displayName!: string | null;
}

export class LmsAssignmentJourneyGraderAttemptDto {
  @ApiProperty({ format: 'uuid' })
  attemptId!: string;

  @ApiProperty({ minimum: 1 })
  attemptNo!: number;

  @ApiProperty({ format: 'uuid', description: 'Assignment version the attempt answered' })
  versionId!: string;

  @ApiProperty({ type: Number, nullable: true, description: 'Version number of that assignment version' })
  versionNo!: number | null;

  @ApiProperty({ type: String, nullable: true, example: '20.00', description: 'Exact decimal maximum of that version' })
  maxScore!: string | null;

  @ApiProperty({ enum: ['COMMITTED', 'REJECTED', 'PENDING', 'CONFLICTED', 'INDETERMINATE'] })
  outcome!: string;

  @ApiProperty({ description: 'Authoritative server receipt instant (ISO 8601)' })
  receiptAt!: string;

  @ApiProperty({ enum: LMS_JOURNEY_LATENESS_CLASSIFICATIONS, nullable: true })
  lateness!: (typeof LMS_JOURNEY_LATENESS_CLASSIFICATIONS)[number] | null;

  @ApiProperty({ type: [LmsAssignmentJourneyGraderAttemptFileDto] })
  files!: LmsAssignmentJourneyGraderAttemptFileDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Latest result version id' })
  latestResultId!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Latest result version number (0 base when null)' })
  latestResultVersion!: number | null;

  @ApiProperty({ type: LmsAssignmentJourneyGraderLearnerDto })
  learner!: LmsAssignmentJourneyGraderLearnerDto;
}

export class LmsAssignmentJourneyGraderAttemptPageDto {
  @ApiProperty({ type: [LmsAssignmentJourneyGraderAttemptDto], maxItems: 100 })
  data!: LmsAssignmentJourneyGraderAttemptDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** POST /assignments/:id/publications/:publicationId/deliveries/:deliveryId/retry (FR-003). */
export class LmsAssignmentJourneyRetryDeliveryDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent id; a retry reuses it' })
  @IsUUID()
  intent_id!: string;
}

export class LmsAssignmentJourneyDeliveryRetryResultDto {
  @ApiProperty({ format: 'uuid' })
  deliveryId!: string;

  @ApiProperty({ enum: ['PENDING', 'PROVIDER_ACCEPTED', 'DELIVERED', 'FAILED', 'INDETERMINATE'] })
  state!: string;
}
