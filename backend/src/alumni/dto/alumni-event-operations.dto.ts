import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Feature 48 event-operation DTOs (FR-008..FR-014). No DTO accepts an audience
 * filter, a recipient list or an "all alumni" flag: audiences and recipients
 * are derived on the server, so such keys are refused with 400.
 */
const INTENT_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export class AlumniEventOpsIntentDto {
  @ApiProperty({
    description: 'Logical mutation id (replay returns the committed fact)',
  })
  @IsString()
  @Matches(INTENT_PATTERN)
  intent_id!: string;

  @ApiProperty({ description: 'Leaf school (ADR-006)', format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniEventOpsEventParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;
}

export class AlumniEventOpsVersionParamDto extends AlumniEventOpsEventParamDto {
  @ApiProperty({
    maximum: 2147483647,
    description: 'Exact event version to publish',
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  v!: number;
}

export class AlumniEventOpsChildParamDto extends AlumniEventOpsEventParamDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  childId!: string;
}

export class AlumniEventOpsDispatchDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    description: 'Publication whose queued invitations are dispatched',
    format: 'uuid',
  })
  @IsUUID()
  publication_id!: string;
}

export class AlumniEventOpsCheckInDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    maximum: 2147483647,
    description: 'Event version the operator is working',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  event_version!: number;

  @ApiProperty({
    description: 'Registration (participant) checked in',
    format: 'uuid',
  })
  @IsUUID()
  participant_id!: string;

  @ApiProperty({
    description: 'When the participant was observed (UTC)',
    type: String,
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  occurred_at!: string;
}

export class AlumniEventOpsCheckInCorrectionDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    description: 'Corrected observation instant (UTC)',
    type: String,
    format: 'date-time',
  })
  @IsDateString({ strict: true })
  occurred_at!: string;

  @ApiProperty({ description: 'Why the evidence is corrected', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class AlumniEventOpsAttendanceDto extends AlumniEventOpsIntentDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  event_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  participant_id!: string;

  @ApiProperty({
    description: 'Check-in evidence the decision rests on',
    format: 'uuid',
  })
  @IsUUID()
  check_in_id!: string;

  @ApiProperty({ enum: ['PRESENT', 'ABSENT'] })
  @IsIn(['PRESENT', 'ABSENT'])
  outcome!: 'PRESENT' | 'ABSENT';

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Current decision version for compare-and-set (0 when none)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;
}

export class AlumniEventOpsMediaDraftDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    description:
      'Reference to the media object (file grants are a separate contract)',
    maxLength: 256,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  object_ref!: string;

  @ApiProperty({
    description: 'Approved media fields to disclose',
    isArray: true,
    type: String,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique()
  @Matches(/^[a-z][a-z0-9_]{1,63}$/, { each: true })
  fields!: string[];

  @ApiProperty({ description: 'Approved audience code', maxLength: 64 })
  @Matches(/^[A-Z_]{3,64}$/)
  audience!: string;

  @ApiProperty({
    description: 'Identifiable participants (registrations)',
    isArray: true,
    type: String,
    format: 'uuid',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  subject_participant_ids!: string[];
}

export class AlumniEventOpsMediaPublishDto extends AlumniEventOpsIntentDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({
    description: 'Audience the publisher confirms (must equal the draft)',
    maxLength: 64,
  })
  @Matches(/^[A-Z_]{3,64}$/)
  audience!: string;
}

export class AlumniEventOpsFeedbackAnswerDto {
  @ApiProperty({ maxLength: 64 })
  @Matches(/^[a-z][a-z0-9_]{1,63}$/)
  question_ref!: string;

  @ApiProperty({ maxLength: 64 })
  @Matches(/^[a-z0-9][a-z0-9_]{0,63}$/)
  choice_ref!: string;
}

export class AlumniEventOpsFeedbackDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    description: 'Participant (registration) submitting',
    format: 'uuid',
  })
  @IsUUID()
  participant_id!: string;

  @ApiProperty({
    type: [AlumniEventOpsFeedbackAnswerDto],
    description: 'Structured answers only (free text is disabled)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AlumniEventOpsFeedbackAnswerDto)
  answers!: AlumniEventOpsFeedbackAnswerDto[];
}

export class AlumniEventOpsThanksDto extends AlumniEventOpsIntentDto {
  @ApiProperty({
    description: 'Participant (registration) to thank',
    format: 'uuid',
  })
  @IsUUID()
  recipient_participant_id!: string;

  @ApiProperty({
    description: 'Approved minimum-content template reference',
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  content_ref!: string;

  @ApiPropertyOptional({
    description: 'Channel code; must be an approved channel',
    maxLength: 32,
  })
  @IsOptional()
  @Matches(/^[A-Z_]{2,32}$/)
  channel?: string;
}

/**
 * Publish and dispatch accept no query parameter: the audience is derived by
 * the server (feature 81). Declaring no property lets the global validation
 * pipe (forbidNonWhitelisted) refuse any query key before the handler, and the
 * handler still re-checks the bound object.
 *
 * INV-CONTRACT-011: accepts no keys.
 */
export class AlumniEventOpsNoQueryDto {}
