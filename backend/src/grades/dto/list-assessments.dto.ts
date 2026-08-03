import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Query params for `/grades/assessments/list`: an optional free-text name
 * search and parent-class filter. Tenant scoping always comes from the JWT,
 * never the query string.
 */
export class ListAssessmentsQueryDto extends PickType(PaginationQueryDto, [
  'page',
  'limit',
] as const) {
  @ApiPropertyOptional({
    description: 'Case-insensitive substring match on the assessment name',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter to assessments for one parent class',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Filter to assessments in one academic term',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}
