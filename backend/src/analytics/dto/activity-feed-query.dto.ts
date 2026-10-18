import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AUDIT_ACTION_CATEGORIES,
  AuditActionCategory,
} from '../audit-action-taxonomy';

/**
 * Query parameters for the audit-style activity feed.
 *
 * `limit` is clamped to 1-100 (page-size cap per API design spec); `offset`
 * is a non-negative cursor. Both are optional and coerced from query strings.
 */
export class ActivityFeedQueryDto {
  @ApiPropertyOptional({
    description: 'Maximum number of feed items to return (1-100)',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Number of feed items to skip',
    minimum: 0,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({
    description:
      'Case-insensitive search over action, resource, id, and description',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    description: 'Canonical action category applied before pagination',
    enum: AUDIT_ACTION_CATEGORIES,
  })
  @IsOptional()
  @IsIn(AUDIT_ACTION_CATEGORIES)
  category?: AuditActionCategory;
}
