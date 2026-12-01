import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Query for GET grading/scale/effective. With `student_id` the ladder is the
 * learner's own school's (ADR-006, CTO-GRADE-SCALE-SCOPE-002); without it the
 * caller's own single school applies, and a tenant-wide or multi-school caller
 * gets the tenant-wide systems only.
 */
export class GradeScaleEffectiveQueryDto {
  @ApiPropertyOptional({
    description: 'Learner whose school grade scale is returned',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  student_id?: string;
}
