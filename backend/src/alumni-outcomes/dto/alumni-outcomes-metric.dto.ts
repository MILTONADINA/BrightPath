import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Every request names the leaf school it acts in (ADR-006). */
export class AlumniOutcomesScopeQueryDto {
  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;
}

/**
 * FR-001 activation. Elements are optional at the transport layer so a
 * missing element answers the typed ALUMNI.METRIC.NOT_MEASURED with the list
 * of missing elements instead of a generic validation error.
 */
export class AlumniOutcomesActivateMetricDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per activation' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  event_inventory_ref?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  purpose?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  legal_basis_ref?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  population?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  denominator_rule?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  nonresponse_rule?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  window?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  retention?: string;

  @ApiPropertyOptional({ minimum: 10, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  min_cohort?: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  access_rule?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  correction_route?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  kill_switch_owner_ref?: string;
}

export const ALUMNI_OUTCOMES_WITHDRAWAL_REASONS = [
  'SOURCE_EVIDENCE_MISSING',
  'NONRESPONSE_EVIDENCE_MISSING',
  'DENOMINATOR_INVALID',
  'CORRECTION_ISSUED',
  'SMALL_COHORT_DISCLOSURE',
] as const;

export class AlumniOutcomesWithdrawMetricDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per act' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Compare-and-set version',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: ALUMNI_OUTCOMES_WITHDRAWAL_REASONS })
  @IsIn(ALUMNI_OUTCOMES_WITHDRAWAL_REASONS)
  reason_code!: (typeof ALUMNI_OUTCOMES_WITHDRAWAL_REASONS)[number];

  @ApiProperty({ maxLength: 200, description: 'Correction record reference' })
  @IsString()
  @Length(1, 200)
  correction_ref!: string;
}

export class AlumniOutcomesKillSwitchDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per act' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}
