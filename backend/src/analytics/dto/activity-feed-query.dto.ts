import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  AUDIT_ACTION_CATEGORIES,
  AuditActionCategory,
} from '../audit-action-taxonomy';
import { AnalyticsPageQueryDto } from './analytics-page-query.dto';

/**
 * Query parameters for the audit-style activity feed. The feed is a live,
 * append-only audit log, not a STATIC_BOUNDED catalogue, so it is keyset
 * paged (API_DESIGN_SPEC): `limit` (1-100) and an opaque `after` cursor come
 * from {@link AnalyticsPageQueryDto}; there is no `offset`.
 */
export class ActivityFeedQueryDto extends AnalyticsPageQueryDto {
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
