import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/** Optional class-section filter for GET /grades/assessment-coverage. */
export class AssessmentCoverageQueryDto {
  @ApiPropertyOptional({
    description: 'Filter assessments by class section',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  classId?: string;
}
