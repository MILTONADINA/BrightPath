import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const DECIMAL = /^\d{1,8}(\.\d{1,2})?$/;
const WEIGHT = /^\d{1,3}(\.\d{1,2})?$/;

/** One component of an approved placement assessment schema (feature-92 FR-010). */
export class PlacementAssessmentSchemaComponentDto {
  @ApiProperty({ maxLength: 64, example: 'workplace_safety' })
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]{1,64}$/)
  component_key!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Length(1, 255)
  label!: string;

  @ApiProperty({ enum: ['categorical', 'numeric'] })
  @IsIn(['categorical', 'numeric'])
  scale_kind!: 'categorical' | 'numeric';

  @ApiPropertyOptional({
    type: [String],
    description: 'Allowed outcome labels (categorical scale only)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  scale_values?: string[];

  @ApiPropertyOptional({ description: 'Decimal string (numeric scale only)' })
  @IsOptional()
  @Matches(DECIMAL)
  scale_min?: string;

  @ApiPropertyOptional({ description: 'Decimal string (numeric scale only)' })
  @IsOptional()
  @Matches(DECIMAL)
  scale_max?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Categorical outcomes that satisfy this component',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  passing_values?: string[];

  @ApiPropertyOptional({
    description:
      'Numeric minimum that satisfies this component (decimal string)',
  })
  @IsOptional()
  @Matches(DECIMAL)
  passing_min?: string;

  @ApiPropertyOptional({
    description:
      'Share of the schema in percent (decimal string). All components carry a weight or none does; weights sum to 100',
  })
  @IsOptional()
  @Matches(WEIGHT)
  weight_percent?: string;

  @ApiProperty({
    type: [String],
    description:
      'Assessor roles that must each record this component. A second assessor exists only when a second role is listed',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  required_roles!: string[];
}

/** POST /tvet/programs/:programId/placement-assessment-schemas body (feature-92 FR-010). */
export class PlacementAssessmentSchemaDto {
  @ApiProperty({ maxLength: 128, example: 'intent-assessment-schema-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Next schema version for the programme (current + 1)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  schema_version!: number;

  @ApiProperty({
    maxLength: 255,
    description: 'Accreditor or programme rule version this schema implements',
  })
  @IsString()
  @Length(1, 255)
  accreditor_ref!: string;

  @ApiProperty({ type: [PlacementAssessmentSchemaComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PlacementAssessmentSchemaComponentDto)
  components!: PlacementAssessmentSchemaComponentDto[];
}
