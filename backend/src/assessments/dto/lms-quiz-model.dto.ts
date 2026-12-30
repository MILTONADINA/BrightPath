import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { LMS_QUESTION_TYPES } from '../lms-quiz-question-schema.helper';
import { EXPLANATION_POLICIES } from '../../common/graph-lms-quiz-model-attempt-policy-helper';

/** Exact non-negative decimal string, at most 4 fractional digits (no floats). */
const DECIMAL = /^(0|[1-9]\d{0,9})(?:\.(\d{1,4}))?$/;

/** Minimum audited purposes an examiner may state for a protected key read. */
export const LMS_QUIZ_KEY_READ_PURPOSES = [
  'MARKING',
  'MODERATION',
  'APPEAL_REVIEW',
] as const;

/** POST /lms/quizzes — exactly one anchor is enforced by the service (FR-001). */
export class LmsQuizCreateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Durable intent id (idempotent replay key).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @ApiProperty({
    description: 'Versioned assessment category reference.',
    maxLength: 120,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  assessment_category_version!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Tertiary offering anchor.',
  })
  @IsOptional()
  @IsUUID()
  offering_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'K-12 class (with subject_id).',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'K-12 subject (with class_id).',
  })
  @IsOptional()
  @IsUUID()
  subject_id?: string;
}

/** PATCH /lms/quizzes/:id — draft-only edit with compare-and-set. */
export class LmsQuizUpdateDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_row_version!: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  assessment_category_version?: string;
}

const REF = { minLength: 1, maxLength: 200 };

/** PUT /lms/quizzes/:id/policies — binds one immutable policy version (FR-002). */
export class LmsQuizPolicyBindDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ example: '10.00', description: 'Exact decimal string.' })
  @Matches(DECIMAL)
  max_score!: string;

  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  score_unit!: string;

  @ApiProperty({ minimum: 0, maximum: 4 })
  @IsInt()
  @Min(0)
  @Max(4)
  score_precision!: number;

  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  scoring_policy_ref!: string;
  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  publication_policy_ref!: string;
  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  timing_policy_ref!: string;
  @ApiProperty({
    format: 'uuid',
    description: 'Opaque id of an lms_accommodation_partitions row (FR-004).',
  })
  @IsUUID()
  accommodation_policy_ref!: string;
  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  attempt_policy_ref!: string;
  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  delivery_policy_ref!: string;
  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  integrity_policy_ref!: string;

  @ApiPropertyOptional({
    ...REF,
    description: 'Separately reviewed proctoring policy; never a Boolean.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  proctoring_review_ref?: string;

  @ApiProperty({ minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  attempts_allowed!: number;

  @ApiProperty({ enum: EXPLANATION_POLICIES })
  @IsIn(EXPLANATION_POLICIES)
  explanation_policy!: string;

  @ApiProperty({ minimum: 1, maximum: 86400 })
  @IsInt()
  @Min(1)
  @Max(86400)
  duration_seconds!: number;

  @ApiProperty({
    format: 'date-time',
    description: 'Canonical instant with offset.',
  })
  @IsISO8601({ strict: true })
  opens_at!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  closes_at!: string;

  @ApiProperty({
    description: 'Whether the opening instant itself is inside the window.',
  })
  @IsBoolean()
  opens_inclusive!: boolean;

  @ApiProperty({
    description: 'Whether the closing instant itself is inside the window.',
  })
  @IsBoolean()
  closes_inclusive!: boolean;

  @ApiProperty({ example: 'Africa/Nairobi', maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  local_timezone!: string;

  @ApiProperty(REF)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  calendar_version!: string;
}

/** POST /lms/quizzes/:id/questions — payload is checked per question_type (FR-003). */
export class LmsQuizQuestionCreateDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ enum: LMS_QUESTION_TYPES })
  @IsIn(LMS_QUESTION_TYPES)
  question_type!: string;

  @ApiProperty({ maxLength: 10000, description: 'Stored as inert text.' })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  prompt!: string;

  @ApiProperty({ example: '2.5', description: 'Exact decimal string.' })
  @Matches(DECIMAL)
  points!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Typed payload, schema v1.',
  })
  @IsObject()
  payload!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'text_alternative + locales.',
  })
  @IsObject()
  accessibility!: Record<string, unknown>;

  @ApiPropertyOptional({
    maxLength: 10000,
    description: 'Stored in the explanation partition.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  explanation?: string;
}

/** PUT /lms/quizzes/:id/questions/order (FR-006). */
export class LmsQuizReorderDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ type: [String], format: 'uuid', maxItems: 200 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  question_ids!: string[];
}

/** PUT /lms/quizzes/:id/keys/:questionId — protected partition write (FR-004). */
export class LmsQuizKeyWriteDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  key_payload?: Record<string, unknown>;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Rubric version reference.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  rubric_ref?: string;
}

/** GET /lms/quizzes/:id/keys/:questionId?purpose= — audited examiner read. */
export class LmsQuizKeyReadQueryDto {
  @ApiProperty({ enum: LMS_QUIZ_KEY_READ_PURPOSES })
  @IsIn(LMS_QUIZ_KEY_READ_PURPOSES)
  purpose!: string;
}

/** POST /lms/quizzes/:id/attempts — the server picks the attempt number (FR-008). */
export class LmsQuizAttemptAllocateDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiPropertyOptional({
    description:
      'Accepted for wire compatibility and IGNORED: never authority.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  attempt_no?: number;
}

/** PUT /lms/attempts/:id/answers/:questionId — one versioned answer entry (FR-007). */
export class LmsQuizAnswerSaveDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ minimum: 1, maximum: 1000000 })
  @IsInt()
  @Min(1)
  @Max(1000000)
  sequence_no!: number;

  @ApiProperty({ enum: LMS_QUESTION_TYPES })
  @IsIn(LMS_QUESTION_TYPES)
  response_type!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  response!: Record<string, unknown>;
}
