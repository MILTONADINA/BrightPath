import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query params for the HOD-assignment list endpoint.
 * `departmentId` narrows the result to a single department when supplied.
 */
export class HodAssignmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter assignments by department id' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}

/**
 * Query params for the eligible-HOD lookup. `schoolId` (organization id) scopes
 * the candidate list; tenant isolation is still enforced from the JWT.
 */
export class EligibleHodQueryDto {
  @ApiPropertyOptional({ description: 'Organization (school) id to scope by' })
  @IsOptional()
  @IsUUID()
  schoolId?: string;
}

/**
 * Query params for the department-presets endpoint. `level` is the institution
 * level (e.g. `secondary`, `university`) used to pick the preset list.
 */
export class DepartmentPresetsQueryDto {
  @ApiPropertyOptional({
    description: 'Institution level to fetch presets for',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  level?: string;
}
