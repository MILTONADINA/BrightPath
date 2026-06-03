import { IsString, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateAssessmentStatusDto {
  @ApiProperty({
    description: 'New status for the assessment',
    enum: ['draft', 'published', 'closed', 'graded'],
  })
  @IsString()
  @IsIn(['draft', 'published', 'closed', 'graded'])
  status!: string;
}
