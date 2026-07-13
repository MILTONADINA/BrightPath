import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query for GET /grades/student/:studentId/with-assessments. */
export class WithAssessmentsQueryDto {
  @ApiPropertyOptional({
    description: 'Max recent graded assessments to return (1–100)',
    default: 5,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
