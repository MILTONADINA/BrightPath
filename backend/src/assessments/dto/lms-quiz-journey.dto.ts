import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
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

/**
 * BPB-LMS-QUIZ-JOURNEY (feature 70) DTOs. Every class name carries the LmsQuizJourney prefix.
 * Responses never carry answer keys, explanations, results or another learner's data (SC-005).
 */

const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const CURSOR = /^[0-9a-f-]{36}$/;

export class LmsQuizJourneyScopeQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006)' })
  @IsUUID()
  organization_id!: string;
}

export class LmsQuizJourneyListQueryDto extends LmsQuizJourneyScopeQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor (id of the last row)',
  })
  @IsOptional()
  @IsString()
  @Matches(CURSOR, { message: 'cursor is invalid' })
  after?: string;
}

export class LmsQuizJourneyAttemptListQueryDto extends LmsQuizJourneyListQueryDto {
  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Published version; default the latest',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version?: number;
}

export class LmsQuizJourneyPublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Durable intent bound to the Idempotency-Key',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Draft version the publication compares against',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    example: '2026-11-20T08:00',
    description: 'School-local opening wall time',
  })
  @IsString()
  @Matches(LOCAL_DATETIME)
  window_opens_local!: string;

  @ApiProperty({
    example: '2026-11-20T17:00',
    description: 'School-local closing wall time',
  })
  @IsString()
  @Matches(LOCAL_DATETIME)
  window_closes_local!: string;

  @ApiProperty({
    example: 'Africa/Nairobi',
    description: 'IANA timezone of the school',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  timezone!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'School calendar version the window is read in',
  })
  @IsUUID()
  calendar_version_id!: string;
}

export class LmsQuizJourneyStartDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The exact published version the learner opened',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

export class LmsQuizJourneyAnswerDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    minimum: 1,
    description: 'Per-attempt save sequence; exactly last + 1',
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  sequence!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Answer payload',
  })
  @IsObject()
  response!: Record<string, unknown>;

  @ApiPropertyOptional({
    minimum: 0,
    description:
      'Client monotonic elapsed ms since start; evidence only, never authority',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  client_elapsed_ms?: number;
}

export class LmsQuizJourneySubmitDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    description: 'Client-reported local time; stored as evidence only',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  client_reported_at?: string;
}

export class LmsQuizJourneyExtensionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 86400,
    description: 'Seconds added to the deadline',
  })
  @IsInt()
  @Min(1)
  @Max(86_400)
  extra_seconds!: number;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Approved accommodation version',
  })
  @IsOptional()
  @IsUUID()
  accommodation_version_id?: string;
}

export class LmsQuizJourneyReconcileDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LmsQuizJourneyPublicationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) quiz_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() cohort_size!: number;
  @ApiProperty() window_opens_at!: string;
  @ApiProperty() window_closes_at!: string;
  @ApiProperty() timezone!: string;
  @ApiProperty() question_count!: number;
  @ApiProperty() published_at!: string;
}

export class LmsQuizJourneyQuestionRefDto {
  @ApiProperty({ format: 'uuid' }) question_id!: string;
  @ApiProperty({ format: 'uuid' }) question_version_id!: string;
  @ApiProperty() position!: number;
}

export class LmsQuizJourneyAttemptDto {
  @ApiProperty({ format: 'uuid' }) attempt_id!: string;
  @ApiProperty({ format: 'uuid' }) publication_id!: string;
  @ApiProperty() attempt_no!: number;
  @ApiProperty({
    enum: [
      'in_progress',
      'submitted',
      'auto_submitted',
      'expired',
      'invalidated',
    ],
  })
  status!: string;
  @ApiProperty() server_now!: string;
  @ApiProperty() server_started_at!: string;
  @ApiProperty() deadline_at!: string;
  @ApiProperty({ description: 'Seed for the monotonic client countdown' })
  remaining_ms!: number;
  @ApiProperty({ description: 'Highest acknowledged save sequence' })
  last_sequence!: number;
  @ApiPropertyOptional({ type: String, nullable: true }) final_at!:
    string | null;
  @ApiProperty({ description: 'Always false until the result policy opens' })
  results_available!: boolean;
  @ApiPropertyOptional({ type: [LmsQuizJourneyQuestionRefDto] })
  questions?: LmsQuizJourneyQuestionRefDto[];
}

export class LmsQuizJourneyAnswerAckDto {
  @ApiProperty({ format: 'uuid' }) attempt_id!: string;
  @ApiProperty() sequence!: number;
  @ApiProperty({ enum: ['saved', 'replayed'] }) outcome!: string;
  @ApiProperty() server_now!: string;
  @ApiProperty() deadline_at!: string;
  @ApiProperty() remaining_ms!: number;
}

export class LmsQuizJourneyQuizSummaryDto {
  @ApiProperty({ format: 'uuid' }) quiz_id!: string;
  @ApiProperty({ format: 'uuid' }) publication_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() window_opens_at!: string;
  @ApiProperty() window_closes_at!: string;
}
