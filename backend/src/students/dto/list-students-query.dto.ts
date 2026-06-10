import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query DTO for GET /students.
 *
 * The controller has always READ search/status/class_id, but they were never
 * declared on a DTO — with the global forbidNonWhitelisted ValidationPipe,
 * any request actually USING a filter got 400 VALIDATION.FAILED (audit
 * finding FE-1 follow-up: useStudents({status:'active'}) callers were
 * silently broken; the portal shipped client-side filtering as a stopgap).
 */
export class ListStudentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Free-text filter (name, admission number, guardian)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ description: 'Enrollment status filter' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter to a single class',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;
}
