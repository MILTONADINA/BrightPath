import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RISK_ALERT_STATUSES } from './predictive-query.dto';

/** `meta` of a keyset page; pass `nextCursor` back as `after`. */
export class KeysetPageMetaDto {
  @ApiProperty({ type: 'integer', description: 'Page size applied' })
  limit!: number;

  @ApiProperty({ description: 'True when more rows follow this page' })
  hasMore!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page, null on the last page',
  })
  nextCursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  mode!: 'LIVE_KEYSET';
}

export class RiskAlertItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiPropertyOptional() student_name?: string;
  @ApiProperty() alert_type!: string;
  @ApiProperty() severity!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ enum: RISK_ALERT_STATUSES }) status!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiPropertyOptional({ format: 'date-time' }) acknowledged_at?: string;
  @ApiPropertyOptional({ format: 'date-time' }) resolved_at?: string;
}

export class RiskAlertPageDto {
  @ApiProperty({ type: [RiskAlertItemDto] }) data!: RiskAlertItemDto[];
  @ApiProperty({ type: KeysetPageMetaDto }) meta!: KeysetPageMetaDto;
}

export class ReportTemplateItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty() report_type!: string;
  @ApiProperty({ type: Object, nullable: true })
  query_config!: Record<string, unknown> | null;
  @ApiProperty({ type: Object, nullable: true })
  visualization_config!: Record<string, unknown> | null;
  @ApiProperty({ type: Object, nullable: true })
  filters!: Record<string, unknown> | null;
  @ApiProperty() is_public!: boolean;
  @ApiProperty({ type: String, nullable: true }) created_by!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class ReportTemplatePageDto {
  @ApiProperty({ type: [ReportTemplateItemDto] })
  data!: ReportTemplateItemDto[];
  @ApiProperty({ type: KeysetPageMetaDto }) meta!: KeysetPageMetaDto;
}

export class SuccessDto {
  @ApiProperty() success!: boolean;
}

export class ActivityFeedItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() tenant_id!: string;
  @ApiProperty() user_id!: string;
  @ApiProperty() action!: string;
  @ApiProperty() entity_type!: string;
  @ApiProperty() entity_id!: string;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  details?: Record<string, unknown>;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ActivityCategoryDto {
  @ApiProperty() value!: string;
  @ApiProperty() label!: string;
}

export class ActivityFeedMetaDto extends KeysetPageMetaDto {
  @ApiProperty({ type: [ActivityCategoryDto] })
  categories!: ActivityCategoryDto[];
}

export class ActivityFeedPageDto {
  @ApiProperty({ type: [ActivityFeedItemDto] }) data!: ActivityFeedItemDto[];
  @ApiProperty({ type: ActivityFeedMetaDto }) meta!: ActivityFeedMetaDto;
}
