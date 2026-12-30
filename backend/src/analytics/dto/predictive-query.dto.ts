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

const RISK_ALERT_CUE_STATES = [
  'SUGGESTED',
  'UNDER_REVIEW',
  'DISMISSED',
] as const;

/**
 * Query for the risk-alert list, keyset paged. FR-007: alerts are
 * review-required cues, so there is no severity filter; `state` selects a cue
 * state and the legacy `status` (new / acknowledged / resolved) is kept for
 * existing callers. `state` wins when both are sent.
 */
export class RiskAlertsQueryDto extends AnalyticsPageQueryDto {
  @ApiPropertyOptional({
    maxLength: 20,
    description: 'Legacy status filter: new, acknowledged or resolved',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  status?: string;

  @ApiPropertyOptional({ enum: RISK_ALERT_CUE_STATES })
  @IsOptional()
  @IsIn(RISK_ALERT_CUE_STATES)
  state?: (typeof RISK_ALERT_CUE_STATES)[number];
}
