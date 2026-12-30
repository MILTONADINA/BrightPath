import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export const ALUMNI_OUTCOMES_COHORT_PURPOSES = [
  'RESEARCH',
  'REGULATORY',
] as const;

/** FR-003: the exact research or regulatory cohort, period and provenance. */
export class AlumniOutcomesFreezeCohortDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per cohort freeze' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ALUMNI_OUTCOMES_COHORT_PURPOSES })
  @IsIn(ALUMNI_OUTCOMES_COHORT_PURPOSES)
  purpose!: (typeof ALUMNI_OUTCOMES_COHORT_PURPOSES)[number];

  @ApiProperty({ format: 'date' })
  @IsDateString()
  period_start!: string;

  @ApiProperty({ format: 'date' })
  @IsDateString()
  period_end!: string;

  @ApiProperty({ minimum: 1900, maximum: 2200 })
  @IsInt()
  @Min(1900)
  @Max(2200)
  graduation_year_from!: number;

  @ApiProperty({ minimum: 1900, maximum: 2200 })
  @IsInt()
  @Min(1900)
  @Max(2200)
  graduation_year_to!: number;

  @ApiProperty({ maxLength: 200, description: 'Provenance reference' })
  @IsString()
  @Length(1, 200)
  provenance_ref!: string;

  @ApiProperty({ maxLength: 1000, description: 'Selection-bias limits' })
  @IsString()
  @Length(1, 1000)
  selection_bias_note!: string;
}

export class AlumniOutcomesEmploymentQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  cohort_id!: string;

  @ApiPropertyOptional({
    description:
      'Ask for a complete-population label; refused unless every member is observed',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  claim_complete_population?: boolean;
}
