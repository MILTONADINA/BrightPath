import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const CODE = /^[A-Z][A-Z0-9_]{0,39}$/;

export class WorkLeaveCriterionDto {
  @ApiProperty({ example: 'LESSON_PLANNING' })
  @Matches(CODE)
  code!: string;

  @ApiProperty({
    maxLength: 300,
    description: 'Published job-related description',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  description!: string;
}

/** FR-013: published, job-related criteria and the source kinds they permit. */
export class WorkLeavePublishCriteriaDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    example: 'DEVELOPMENT',
    description: 'Purpose the criteria are limited to',
  })
  @Matches(CODE)
  purpose!: string;

  @ApiProperty({ type: [WorkLeaveCriterionDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveCriterionDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  criteria!: WorkLeaveCriterionDto[];

  @ApiProperty({
    type: [String],
    example: ['LESSON_OBSERVATION'],
    description: 'Source kinds an assessment may cite',
  })
  @Matches(CODE, { each: true })
  @ArrayMaxSize(20)
  permitted_sources!: string[];
}

export class WorkLeaveSourceRefDto {
  @ApiProperty({ example: 'LESSON_OBSERVATION' })
  @Matches(CODE)
  kind!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  ref!: string;

  @ApiProperty({ maxLength: 40, description: 'Exact source version cited' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  version!: string;
}

export class WorkLeaveRatingDto {
  @ApiProperty()
  @Matches(CODE)
  criterion_code!: string;

  @ApiProperty({ maxLength: 40 })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  rating!: string;
}

/**
 * FR-013 / FR-014: record an assessment, or correct one (assessment_id +
 * expected_version) as a new linked version. Pay, promotion, discipline and
 * termination fields do not exist here (unknown fields are rejected).
 */
export class WorkLeaveRecordAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ example: 'DEVELOPMENT' })
  @Matches(CODE)
  purpose!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  criteria_version_id!: string;

  @ApiProperty({ type: [WorkLeaveSourceRefDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveSourceRefDto)
  @ArrayMaxSize(30)
  source_refs!: WorkLeaveSourceRefDto[];

  @ApiProperty({ type: [WorkLeaveRatingDto] })
  @ValidateNested({ each: true })
  @Type(() => WorkLeaveRatingDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  ratings!: WorkLeaveRatingDto[];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reasons!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Existing assessment to correct',
  })
  @IsOptional()
  @IsUUID()
  assessment_id?: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Current version when correcting',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
}

export const RESPONSE_KINDS = ['RESPONSE', 'ACCOMMODATION_REQUEST'] as const;

export class WorkLeaveAssessmentResponseDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({ enum: RESPONSE_KINDS })
  @IsIn(RESPONSE_KINDS)
  kind!: (typeof RESPONSE_KINDS)[number];

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;
}

export class WorkLeaveAssessmentAppealDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  grounds!: string;
}
