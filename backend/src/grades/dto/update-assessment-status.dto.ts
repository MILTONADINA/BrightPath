import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const ASSESSMENT_STATUSES = [
  'draft',
  'published',
  'submitted',
  'verified',
  'released',
] as const;

// The qualified name avoids a Swagger collision with the assessments module.
// `submitted` is the only source state accepted by the HOD approval endpoint,
// so the generic teacher transition must be able to reach it.
export class GradesUpdateAssessmentStatusDto {
  @ApiProperty({
    description: 'New status for the assessment',
    enum: ASSESSMENT_STATUSES,
  })
  @IsString()
  @IsIn(ASSESSMENT_STATUSES)
  status!: string;
}
