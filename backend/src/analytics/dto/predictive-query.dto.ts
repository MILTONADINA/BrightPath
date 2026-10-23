import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { AnalyticsPageQueryDto } from './analytics-page-query.dto';

export const RISK_ALERT_STATUSES = [
  'new',
  'acknowledged',
  'resolved',
  'dismissed',
] as const;
export const RISK_ALERT_SEVERITIES = [
  'low',
  'medium',
  'high',
  'critical',
] as const;

/** Query for grade-trend history: number of recent periods to return. */
export class GradeTrendsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  periods?: number;
}

/** Query for the recent-alerts feed: max items to return. */
export class RecentAlertsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Query for policy templates: optional category (policy_type) filter. */
export class PolicyTemplatesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;
}

/** Query for the risk-alert list: status/severity filters plus limit/after. */
export class RiskAlertsQueryDto extends AnalyticsPageQueryDto {
  @ApiPropertyOptional({
    description: 'Lifecycle status filter',
    enum: RISK_ALERT_STATUSES,
  })
  @IsOptional()
  @IsIn(RISK_ALERT_STATUSES)
  status?: string;

  @ApiPropertyOptional({
    description: 'Severity filter',
    enum: RISK_ALERT_SEVERITIES,
  })
  @IsOptional()
  @IsIn(RISK_ALERT_SEVERITIES)
  severity?: string;
}
