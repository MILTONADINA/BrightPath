import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const ASSESSMENT_STATUSES = [
  'draft',
  'published',
  'verified',
  'released',
] as const;

export class UpdateAssessmentStatusDto {
  @ApiProperty({
    description: 'New status for the assessment',
    enum: ASSESSMENT_STATUSES,
  })
  @IsString()
  @IsIn(ASSESSMENT_STATUSES)
  status!: string;
}
