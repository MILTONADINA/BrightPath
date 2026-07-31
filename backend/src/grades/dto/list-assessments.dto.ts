import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Query params for `/grades/assessments/list`: an optional free-text name
 * search and parent-class filter. Tenant scoping always comes from the JWT,
 * never the query string.
 */
export class ListAssessmentsQueryDto {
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
}
