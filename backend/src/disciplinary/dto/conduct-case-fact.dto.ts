import { Type } from 'class-transformer';
import {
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

export const CASE_FACT_KINDS = [
  'protective_measure',
  'investigation',
  'allegation',
  'evidence_disclosure',
  'finding',
  'sanction',
  'appeal',
  'correction',
  'restoration',
] as const;

/**
 * FR-003: one versioned case fact. The global ValidationPipe runs with
 * whitelist + forbidNonWhitelisted, so a status, finding, tenant or version
 * field is refused with 400 before any service runs. The version and the
 * authority are server-derived.
 */
export class CreateCaseFactDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay with it yields one fact',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The independent case fact being recorded',
    enum: CASE_FACT_KINDS,
  })
  @IsIn(CASE_FACT_KINDS)
  fact_kind!: (typeof CASE_FACT_KINDS)[number];

  @ApiProperty({
    description: 'Closed reason code for this fact (lowercase, underscores)',
    example: 'safety_interim',
    maxLength: 120,
  })
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9_]+$/)
  reason_code!: string;
}

/** GET incidents/:id/facts query: one known fact kind and a page of at most 100. */
export class ConductCaseFactListQueryDto {
  @ApiProperty({ enum: CASE_FACT_KINDS })
  @IsIn(CASE_FACT_KINDS)
  fact_kind!: (typeof CASE_FACT_KINDS)[number];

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
