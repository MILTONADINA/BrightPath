import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Largest and default page of `GET /teacher/parents` (project rule: max 100). */
export const TEACHER_PARENTS_MAX_PAGE = 100;

/**
 * Round 1b AE-03: `GET /teacher/parents` returned every guardian of the
 * teacher's classes in one answer and ignored `limit`. Both parameters are
 * optional so existing callers keep working, but the answer is always a
 * bounded page, ordered by guardian id.
 */
export class TeacherParentsPageQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: TEACHER_PARENTS_MAX_PAGE,
    description: 'Guardians per page.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Cursor: the id of the last guardian of the previous page. A page shorter than `limit` is the last one.',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}
