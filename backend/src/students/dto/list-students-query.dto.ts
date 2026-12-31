import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { STUDENT_STATUSES } from './update-student-status.dto';
import { OffsetPaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query DTO for GET /students.
 *
 * The controller has always READ search/status/class_id, but they were never
 * declared on a DTO — with the global forbidNonWhitelisted ValidationPipe,
 * any request actually USING a filter got 400 VALIDATION.FAILED (audit
 * finding FE-1 follow-up: useStudents({status:'active'}) callers were
 * silently broken; the portal shipped client-side filtering as a stopgap).
 */
export class ListStudentsQueryDto extends OffsetPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Free-text filter (name, admission number, guardian)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    description: 'Student status filter',
    enum: STUDENT_STATUSES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(STUDENT_STATUSES)
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter to a single class',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description:
      'List one school only. It must be a school the caller may read; it narrows the list and never widens it.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}
