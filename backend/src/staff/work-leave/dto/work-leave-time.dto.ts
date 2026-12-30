import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DAY } from './work-leave-terms.dto';

export const CLOCK_DIRECTIONS = ['IN', 'OUT'] as const;

class WorkLeaveObservationBaseDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ enum: CLOCK_DIRECTIONS })
  @IsIn(CLOCK_DIRECTIONS)
  direction!: (typeof CLOCK_DIRECTIONS)[number];

  @ApiProperty({ example: '2026-03-02', description: 'School-local work day' })
  @Matches(DAY)
  work_date!: string;
}

/** FR-005: manual entry records who, source note and time uncertainty. */
export class WorkLeaveManualObservationDto extends WorkLeaveObservationBaseDto {
  @ApiProperty({
    example: '2026-03-02T07:45:00Z',
    description: 'Instant the entry asserts',
  })
  @IsISO8601({ strict: true })
  observed_at!: string;

  @ApiProperty({
    minimum: 0,
    maximum: 86400,
    description: 'Uncertainty of observed_at in seconds',
  })
  @IsInt()
  @Min(0)
  @Max(86400)
  uncertainty_seconds!: number;

  @ApiProperty({
    maxLength: 300,
    description: 'Source of the manual entry (e.g. paper register)',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  entry_reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Observation this entry corrects',
  })
  @IsOptional()
  @IsUUID()
  corrects_id?: string;
}

/** FR-006: QR capture bound to device + person; the nonce is single-use. */
export class WorkLeaveQrObservationDto extends WorkLeaveObservationBaseDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  device_id!: string;

  @ApiProperty({ minLength: 16, maxLength: 200 })
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  qr_nonce!: string;

  @ApiProperty({
    description: 'Device clock reading; recorded as skew, never trusted',
  })
  @IsISO8601({ strict: true })
  device_time!: string;
}

/** FR-007: card capture bound to the CURRENT card assignment; read id single-use. */
export class WorkLeaveCardObservationDto extends WorkLeaveObservationBaseDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  card_ref!: string;

  @ApiProperty({ minLength: 8, maxLength: 200 })
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  read_id!: string;

  @ApiProperty()
  @IsISO8601({ strict: true })
  device_time!: string;
}

/**
 * FR-008 / FR-009: location and biometric observations. The body carries no
 * coordinates and no template: unknown fields are rejected (forbidNonWhitelisted),
 * so raw templates never reach general staff records.
 */
export class WorkLeaveRestrictedObservationDto extends WorkLeaveObservationBaseDto {}

export class WorkLeaveDayQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ example: '2026-03-01' })
  @Matches(DAY)
  from!: string;

  @ApiProperty({
    example: '2026-03-31',
    description: 'At most 31 days after from',
  })
  @Matches(DAY)
  to!: string;
}
