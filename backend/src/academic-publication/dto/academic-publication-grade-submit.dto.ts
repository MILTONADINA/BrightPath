import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ACADEMIC_COHORT_MAX } from './academic-publication-common.dto';

export class AcademicPublicationLearnerBaseVersionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

/** Submit a complete assessment cohort of drafts (BP-GRADE-SUBMIT-001). */
export class AcademicPublicationSubmitGradesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ type: [AcademicPublicationLearnerBaseVersionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ACADEMIC_COHORT_MAX)
  @ValidateNested({ each: true })
  @Type(() => AcademicPublicationLearnerBaseVersionDto)
  base_versions!: AcademicPublicationLearnerBaseVersionDto[];
}
