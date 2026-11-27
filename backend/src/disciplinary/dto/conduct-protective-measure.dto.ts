import { Type } from 'class-transformer';
import {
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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PROTECTIVE_ACTIONS } from '../conduct/conduct-protective-measure.policy';

/**
 * FR-002 / US-60.2: one emergency protective measure. The global ValidationPipe
 * runs with whitelist and forbidNonWhitelisted, so a finding, sanction, status,
 * tenant or safety-authority field is refused with 400. The safety authority is
 * the authenticated actor (checked against the school's safety capability), and
 * the creation instant is server-derived.
 */
export class CreateProtectiveMeasureDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay with it yields one measure',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Least-restrictive approved protective action',
    enum: PROTECTIVE_ACTIONS,
  })
  @IsIn(PROTECTIVE_ACTIONS)
  action!: (typeof PROTECTIVE_ACTIONS)[number];

  @ApiProperty({
    description: 'Closed reason code (lowercase, underscores)',
    maxLength: 120,
  })
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9_]+$/)
  reason_code!: string;

  @ApiProperty({
    description:
      'Independent review-by instant; after creation, no later than expiry',
    format: 'date-time',
  })
  @IsDateString()
  review_by!: string;

  @ApiProperty({
    description: 'Expiry instant of the measure',
    format: 'date-time',
  })
  @IsDateString()
  expires_at!: string;
}

/** GET incidents/:id/protective-measures query: a page of at most 100. */
export class ConductProtectiveMeasureListQueryDto {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
