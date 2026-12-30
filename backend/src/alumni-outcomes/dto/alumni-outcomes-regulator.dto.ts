import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class AlumniOutcomesRegulatorSubmissionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per submission' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 50, description: 'Target regulator code' })
  @Matches(/^[A-Z0-9_-]{2,50}$/)
  regulator!: string;

  @ApiProperty({
    maxLength: 50,
    description: 'Regulator the dataset was formatted for',
  })
  @Matches(/^[A-Z0-9_-]{2,50}$/)
  schema_regulator!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Length(1, 50)
  schema_version!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Exact submission authority reference',
  })
  @IsString()
  @Length(1, 200)
  authority_ref!: string;

  @ApiProperty({ format: 'uuid', description: 'Frozen REGULATORY cohort' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  dataset_fields!: string[];

  @ApiPropertyOptional({
    description:
      'Category mapping; mapping NONRESPONSE to any outcome is rejected',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsOptional()
  @IsObject()
  category_mapping?: Record<string, string>;
}

export const ALUMNI_OUTCOMES_CORRECTION_REASONS = [
  'DATA_ERROR',
  'REGULATOR_REQUEST',
  'CONSENT_WITHDRAWN',
  'SCHEMA_CORRECTION',
] as const;

export class AlumniOutcomesRegulatorCorrectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per correction' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ALUMNI_OUTCOMES_CORRECTION_REASONS })
  @IsIn(ALUMNI_OUTCOMES_CORRECTION_REASONS)
  reason_code!: (typeof ALUMNI_OUTCOMES_CORRECTION_REASONS)[number];

  @ApiProperty({
    maxLength: 200,
    description: 'Authentic correction receipt reference',
  })
  @IsString()
  @Length(1, 200)
  receipt_ref!: string;

  @ApiProperty({
    description: 'sha256 of the corrected dataset',
    pattern: '^[a-f0-9]{64}$',
  })
  @Matches(/^[a-f0-9]{64}$/)
  correction_digest!: string;
}
