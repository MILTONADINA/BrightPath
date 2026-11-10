import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

/**
 * Submit one assessment's grade draft to the configured next review state
 * (BP-GRADE-SUBMIT-001, FR-006, CTO answer 3). Both fields name the versions the
 * teacher reviewed: the assessment updated_at and the latest grade updated_at.
 * A change to either since the reviewed version refuses the submit.
 */
export class SubmitAssessmentGradesDto {
  @ApiProperty({
    format: 'date-time',
    description:
      'The assessment updated_at the teacher reviewed (assessment version). Required. A changed assessment is refused with 409 GRADE.STALE_BASE_VERSION.',
  })
  @IsDateString()
  base_version!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'The latest updated_at across the assessment grades the teacher reviewed (grade version). Required. A changed grade is refused with 409 GRADE.STALE_BASE_VERSION.',
  })
  @IsDateString()
  grades_base_version!: string;
}
