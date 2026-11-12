import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Bounds fit the column widths in supabase/migrations/20261110124159_activity_versioned_records.sql. */

export class EnrolParticipationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Learner in the caller school leaf',
  })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 64 })
  @IsString()
  @Length(1, 64)
  period_id!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 128,
    description: 'Replay key (FR-009)',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class ScheduleEventDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  starts_at!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  ends_at!: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @Length(1, 255)
  location?: string;
}

export class ChangeEventDto extends ScheduleEventDto {
  @ApiProperty({
    maximum: 2147483647,
    type: 'integer',
    minimum: 1,
    description: 'Version the change is based on',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class RecordResultDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  participation_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  value!: string;

  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  source_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class ActivityCorrectResultDto {
  @ApiProperty({ maximum: 2147483647, type: 'integer', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  value!: string;

  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  source_ref!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class PublishRecognitionDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 64,
    description: 'Audience the consent covers',
  })
  @IsString()
  @Length(1, 64)
  audience!: string;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

/** FR-009: the withdrawal intent binds the retry-safe effect (effective_to, withdraw_intent_id). */
export class WithdrawParticipationDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class WithdrawPublicationDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}

export class PublishMediaDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  media_object_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 64 })
  @IsString()
  @Length(1, 64)
  audience!: string;

  @ApiProperty({ minLength: 1, maxLength: 128 })
  @IsString()
  @Length(1, 128)
  intent_id!: string;
}
