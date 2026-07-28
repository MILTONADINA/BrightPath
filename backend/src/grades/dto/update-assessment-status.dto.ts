import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const ASSESSMENT_STATUSES = [
  'draft',
  'published',
  'verified',
  'released',
] as const;

// The qualified name keeps Swagger from advertising the assessments module's
// extra "submitted" state on this grades route, whose validator rejects it.
export class GradesUpdateAssessmentStatusDto {
  @ApiProperty({
    description: 'New status for the assessment',
    enum: ASSESSMENT_STATUSES,
  })
  @IsString()
  @IsIn(ASSESSMENT_STATUSES)
  status!: string;
}
