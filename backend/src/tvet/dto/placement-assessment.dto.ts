import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/** One component outcome inside a PlacementAssessmentSubmissionDto (feature-92 FR-011). */
export class PlacementAssessmentOutcomeDto {
  @ApiProperty({ maxLength: 64, example: 'workplace_safety' })
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]{1,64}$/)
  component_key!: string;

  @ApiProperty({
    maxLength: 64,
    description:
      "A label from the component's categorical scale, or a decimal inside its numeric range",
  })
  @IsString()
  @Length(1, 64)
  outcome!: string;
}

/** POST /tvet/attachments/:id/assessments body (feature-92 FR-011). */
export class PlacementAssessmentSubmissionDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-assessment-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The schema version the assessor read; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  schema_version!: number;

  @ApiProperty({
    maxLength: 64,
    description:
      'The assessor role this submission is made in; it must be a role the schema requires',
  })
  @IsString()
  @Length(1, 64)
  role!: string;

  @ApiProperty({
    type: [PlacementAssessmentOutcomeDto],
    description:
      'One outcome for every component the schema requires this role to record',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PlacementAssessmentOutcomeDto)
  outcomes!: PlacementAssessmentOutcomeDto[];
}
