import { IsString, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateAssessmentStatusDto {
  // Must match the real AssessmentStatus enum + transition state machine
  // (draft→published→submitted→verified→released). The old list used
  // non-existent 'closed'/'graded' and OMITTED submitted/verified/released, so
  // every Submit-for-verification / verify / release transition was 400'd.
  @ApiProperty({
    description: 'New status for the assessment',
    enum: ['draft', 'published', 'submitted', 'verified', 'released'],
  })
  @IsString()
  @IsIn(['draft', 'published', 'submitted', 'verified', 'released'])
  status!: string;
}
