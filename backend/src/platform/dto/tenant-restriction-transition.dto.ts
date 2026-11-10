import {
  IsDateString,
  IsInt,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * feature-36 FR-022: one body for restrict (POST /platform/tenants/:id/restrictions)
 * and lift (POST .../restrictions/:rid/lift). The effective time is explicit;
 * nothing is inferred from "now" on the client's behalf.
 */
export class TenantRestrictionTransitionDto {
  @ApiProperty({
    description:
      'Explicit effective time (ISO 8601). Nothing changes before it.',
    format: 'date-time',
  })
  @IsDateString()
  effective_at!: string;

  @ApiProperty({
    description: 'Operator reason, recorded with the transition.',
    maxLength: 500,
  })
  @MaxLength(500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;

  @ApiProperty({
    description:
      'Stable per operation; a replay with the same payload returns the same transition.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Restriction version the caller read (0 when none). Compare-and-set.',
    minimum: 0,
    maximum: 1000000,
  })
  @IsInt()
  @Min(0)
  @Max(1000000)
  base_version!: number;
}
