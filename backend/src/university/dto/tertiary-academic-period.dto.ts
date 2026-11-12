import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
} from 'class-validator';
import { ACADEMIC_PERIOD_MODELS } from '../../academic/tertiary-registration.helper';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * FR-002 / BP-BLUEPRINT-0504-001: append one effective-dated academic period
 * version. Model, timezone and every interval are optional here on purpose: the
 * helper refuses a missing value with a coded error and never infers one.
 */
export class CreateAcademicPeriodVersionDto {
  @ApiProperty({ description: 'Idempotency key for this version intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the period belongs to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Stable key of the academic period',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  period_key!: string;

  @ApiProperty({
    minimum: 0,
    description: 'Version the caller based this append on (0 when none exists)',
  })
  @IsInt()
  @Min(0)
  @Max(1000000)
  base_version!: number;

  @ApiPropertyOptional({
    enum: ACADEMIC_PERIOD_MODELS,
    description: 'Selected period model; no default is applied',
  })
  @IsOptional()
  @IsIn([...ACADEMIC_PERIOD_MODELS])
  model?: (typeof ACADEMIC_PERIOD_MODELS)[number];

  @ApiPropertyOptional({ description: 'IANA timezone of the school' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({ example: '2026-09-01' })
  @IsOptional()
  @Matches(ISO_DAY)
  start_date?: string;

  @ApiPropertyOptional({ example: '2026-12-15' })
  @IsOptional()
  @Matches(ISO_DAY)
  end_date?: string;

  @ApiPropertyOptional({ example: '2026-08-10' })
  @IsOptional()
  @Matches(ISO_DAY)
  registration_start?: string;

  @ApiPropertyOptional({ example: '2026-09-10' })
  @IsOptional()
  @Matches(ISO_DAY)
  registration_end?: string;

  @ApiPropertyOptional({ example: '2026-09-20' })
  @IsOptional()
  @Matches(ISO_DAY)
  add_drop_end?: string;

  @ApiPropertyOptional({ example: '2026-10-12' })
  @IsOptional()
  @Matches(ISO_DAY)
  mid_break_start?: string;

  @ApiPropertyOptional({ example: '2026-10-16' })
  @IsOptional()
  @Matches(ISO_DAY)
  mid_break_end?: string;

  @ApiPropertyOptional({ example: '2026-11-23' })
  @IsOptional()
  @Matches(ISO_DAY)
  exam_start?: string;

  @ApiPropertyOptional({ example: '2026-12-05' })
  @IsOptional()
  @Matches(ISO_DAY)
  exam_end?: string;

  @ApiPropertyOptional({ example: '2026-12-18' })
  @IsOptional()
  @Matches(ISO_DAY)
  result_publication_date?: string;

  @ApiPropertyOptional({
    example: '2026-09-01',
    description:
      'First day this version applies; must be after the prior version',
  })
  @IsOptional()
  @Matches(ISO_DAY)
  effective_from?: string;
}

/** Query for reading a period's versions or the version effective on a date. */
export class AcademicPeriodQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    example: '2026-10-01',
    description: 'Calendar date to resolve',
  })
  @IsOptional()
  @Matches(ISO_DAY)
  on?: string;
}
