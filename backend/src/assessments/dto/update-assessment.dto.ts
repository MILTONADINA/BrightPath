import { PartialType } from '@nestjs/swagger';
import { CreateAssessmentDto, AssessmentStatus } from './create-assessment.dto';
import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAssessmentDto extends PartialType(CreateAssessmentDto) {
  @ApiPropertyOptional({
    enum: AssessmentStatus,
    description: 'Assessment status',
  })
  @IsOptional()
  @IsEnum(AssessmentStatus)
  status?: AssessmentStatus;
}
