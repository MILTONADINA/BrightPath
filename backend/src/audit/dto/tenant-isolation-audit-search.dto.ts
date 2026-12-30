import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';
import { AuditSearchQueryDto } from './audit-search-query.dto';

/**
 * Feature 37 FR-001 / FR-008: GET /audit/search. The filters are the audit
 * search filters; paging is a bound opaque cursor (LIVE_KEYSET) or, with
 * `snapshot_id`, a page of one stable snapshot cohort (SNAPSHOT).
 */
export class TenantIsolationAuditSearchQueryDto extends OmitType(
  AuditSearchQueryDto,
  ['after', 'limit'] as const,
) {
  @ApiPropertyOptional({
    description: 'Page size (1-100, default 25)',
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Authenticated cursor from meta.nextCursor. Bound to GET /audit/search, normalized filters, caller, tenant, school scope, mode, snapshot and expiry. Tampering or replay elsewhere answers PAGE.CURSOR.INVALID (400); restart unsigned legacy traversals.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({
    description:
      'Snapshot to page through (from POST /audit/search/snapshots). Stored snapshot filters select the cohort; supplied query filters do not change it but are bound to the continuation and must remain unchanged.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  snapshot_id?: string;
}

/** Feature 37 FR-001 / FR-009: POST /audit/search/snapshots body. */
export class TenantIsolationAuditSnapshotCreateDto extends OmitType(
  AuditSearchQueryDto,
  ['after', 'limit'] as const,
) {
  @ApiProperty({
    description:
      'Client intent id. A retry with the same id and filters returns the same snapshot; the same id with different filters is refused.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

export class TenantIsolationAuditSnapshotDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['SCHOOL', 'PLATFORM_CONTROL_PLANE'] })
  scope_kind!: string;
  @ApiProperty({ description: 'Cohort upper bound (inclusive), ISO 8601' })
  as_of!: string;
  @ApiProperty({ description: 'Snapshot expiry, ISO 8601' })
  expires_at!: string;
  @ApiProperty({ description: 'Exact authorized cohort size at as_of' })
  cohort_count!: number;
}

export class TenantIsolationAuditFactDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  school_id!: string | null;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  user_id!: string | null;
  @ApiProperty() action!: string;
  @ApiProperty() resource_type!: string;
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  resource_id!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty() created_at!: string;
}

export class TenantIsolationPageCohortDto {
  @ApiProperty() total!: number;
  @ApiProperty() as_of!: string;
  @ApiProperty({ format: 'uuid' }) snapshot_id!: string;
}

export class TenantIsolationPageMetaDto {
  @ApiProperty({ enum: ['LIVE_KEYSET', 'SNAPSHOT', 'STATIC_BOUNDED'] })
  consistency!: string;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiPropertyOptional({ type: String, nullable: true }) nextCursor!:
    string | null;
  @ApiPropertyOptional({ type: TenantIsolationPageCohortDto })
  cohort?: TenantIsolationPageCohortDto;
  @ApiProperty({
    description: 'True only for a SNAPSHOT page bound to an exact cohort',
  })
  complete_cohort!: boolean;
  @ApiProperty({ enum: ['VERIFIED', 'UNVERIFIED'] })
  integrity!: string;
}

export class TenantIsolationAuditSearchResponseDto {
  @ApiProperty({ type: [TenantIsolationAuditFactDto] })
  data!: TenantIsolationAuditFactDto[];
  @ApiProperty({ type: TenantIsolationPageMetaDto })
  meta!: TenantIsolationPageMetaDto;
}
