import {
  IsDateString,
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PROTECTIVE_ACTIONS } from '../conduct/conduct-protective-measure.policy';

/**
 * FR-002 / US-60.2: one emergency protective measure. The global ValidationPipe
 * runs with whitelist and forbidNonWhitelisted, so a finding, sanction, status
 * or tenant field is refused with 400. The creation instant is server-derived.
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
    description: 'Named safety authority accountable for the measure',
    format: 'uuid',
  })
  @IsUUID()
  safety_authority_id!: string;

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
