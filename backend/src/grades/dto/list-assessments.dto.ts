import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Query params for the portal's `/grades/assessments/list` route. Only a
 * free-text `search` (matched against the assessment name) is whitelisted —
 * tenant scoping always comes from the JWT, never the query string.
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
}
