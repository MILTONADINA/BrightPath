import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body for PATCH /assignments/submissions/:id/return — flips a graded
 * submission back to the student, optionally attaching/overriding feedback.
 */
export class ReturnSubmissionDto {
  @ApiPropertyOptional({ description: 'Feedback shown to the student.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  feedback?: string;
}
