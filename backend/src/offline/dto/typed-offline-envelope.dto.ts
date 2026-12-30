import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Feature 39 FR-001: response projection of an admitted offline envelope. */
export class TypedOfflineEnvelopeAuthorityDto {
  @ApiProperty() catalogue_operation_id!: string;
}

export class TypedOfflineEnvelopePartitionDto {
  @ApiProperty({ format: 'uuid' }) principal_id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ description: 'ADR-006 leaf school (organization) id' })
  school_id!: string;
  @ApiProperty() schema_profile_version!: string;
}

export class TypedOfflineEnvelopeVersionsDto {
  @ApiProperty() dataset_version!: string;
  @ApiProperty({ type: [String] }) operation_versions!: string[];
}

export class TypedOfflineEnvelopeLimitsDto {
  @ApiProperty({ minimum: 1 }) max_items!: number;
  @ApiProperty({ minimum: 1 }) max_bytes!: number;
}

export class TypedOfflineEnvelopeStaleStateDto {
  @ApiProperty({ minimum: 1 }) max_age_seconds!: number;
  @ApiProperty({ enum: ['LOCK', 'READ_ONLY_LABELLED'] }) on_stale!:
    'LOCK' | 'READ_ONLY_LABELLED';
}

export class TypedOfflineEnvelopeSummaryDto {
  @ApiProperty() journey_id!: string;
  @ApiProperty({ type: TypedOfflineEnvelopeAuthorityDto })
  preload_authority!: TypedOfflineEnvelopeAuthorityDto;
  @ApiProperty({ type: TypedOfflineEnvelopePartitionDto })
  partition!: TypedOfflineEnvelopePartitionDto;
  @ApiProperty({ type: TypedOfflineEnvelopeVersionsDto })
  versions!: TypedOfflineEnvelopeVersionsDto;
  @ApiProperty({ type: TypedOfflineEnvelopeLimitsDto })
  limits!: TypedOfflineEnvelopeLimitsDto;
  @ApiProperty({ type: TypedOfflineEnvelopeStaleStateDto })
  stale_state!: TypedOfflineEnvelopeStaleStateDto;
  @ApiProperty({ enum: ['LOCAL_PENDING'] })
  local_result_label!: 'LOCAL_PENDING';
  @ApiProperty({
    description: 'Explicit device-loss-before-sync RPO limitation (FR-002)',
  })
  device_loss_rpo_statement!: string;
}

/** GET /offline/preload response when an envelope is admitted. */
export class TypedOfflinePreloadResponseDto {
  @ApiProperty({ type: TypedOfflineEnvelopeSummaryDto })
  envelope!: TypedOfflineEnvelopeSummaryDto;
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  students!: unknown[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  classes!: unknown[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  subjects!: unknown[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  attendance!: unknown[];
  @ApiProperty({ type: 'array', items: { type: 'object' } })
  messages!: unknown[];
}

/** POST /sync/offline-pack response when an envelope is admitted. */
export class TypedOfflinePackResponseDto {
  @ApiProperty({ type: TypedOfflineEnvelopeSummaryDto })
  envelope!: TypedOfflineEnvelopeSummaryDto;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'object' } },
  })
  data!: Record<string, unknown[]>;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
  })
  deletes?: Record<string, string[]>;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Withheld on a partial pack',
  })
  lastSync?: string | null;
  @ApiPropertyOptional() partial?: boolean;
  @ApiPropertyOptional({ type: [String] }) failedTables?: string[];
}
