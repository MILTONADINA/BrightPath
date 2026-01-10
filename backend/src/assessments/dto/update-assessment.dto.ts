import { PartialType } from '@nestjs/mapped-types';
import { CreateAssessmentDto, AssessmentStatus } from './create-assessment.dto';
import { IsOptional, IsEnum } from 'class-validator';

export class UpdateAssessmentDto extends PartialType(CreateAssessmentDto) {
  @IsOptional()
  @IsEnum(AssessmentStatus)
  status?: AssessmentStatus;
}
