import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Filters for the tenant-scoped department list.
 *
 * `name` is an exact (case-insensitive) lookup, not a substring search. This
 * lets import callers resolve one department without depending on which rows
 * happen to fall inside the list endpoint's 100-row response cap.
 */
export class DepartmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Organization (school) ID to scope the department lookup',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive exact department name',
    minLength: 1,
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name?: string;
}
