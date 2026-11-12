import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const PROGRESS_AUDIENCES = [
  'student_self',
  'supervisor_assigned',
] as const;
export type ProgressAudience = (typeof PROGRESS_AUDIENCES)[number];

/**
 * Body for POST /university/research/progress-rules. The frequency is the
 * programme's own approved interval; the API never supplies a default.
 */
export class CreateProgressRuleDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Programme the rule governs', format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({
    description: 'Check-in interval in days, set by the programme',
    minimum: 1,
    maximum: 366,
  })
  @IsInt()
  @Min(1)
  @Max(366)
  frequency_days!: number;

  @ApiProperty({
    description: 'Minimum audience the progress record may be disclosed to',
    enum: PROGRESS_AUDIENCES,
    isArray: true,
    minItems: 1,
    maxItems: 2,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @IsIn(PROGRESS_AUDIENCES as readonly string[], { each: true })
  minimum_audience!: ProgressAudience[];
}

/** Body for POST /university/research/:id/progress (supervisor check-in). */
export class CreateProgressCheckInDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Minimal progress summary (no participant data)',
    minLength: 1,
    maxLength: 2000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  summary!: string;
}
