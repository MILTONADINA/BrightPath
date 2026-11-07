import { Type } from 'class-transformer';
import {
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

/** Query for the risk-alert list: derived status + stored severity filters, keyset paged. */
export class RiskAlertsQueryDto extends AnalyticsPageQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  severity?: string;
}
