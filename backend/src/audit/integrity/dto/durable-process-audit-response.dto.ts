import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One audit fact as returned by GET /audit/events: metadata only, no payload. */
export class DurableProcessAuditFactDto {
  @ApiProperty({ format: 'uuid' })
  audit_event_id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;

  @ApiProperty({ description: 'Per-tenant chain sequence (decimal string)' })
  sequence!: string;

  @ApiProperty()
  fact_class!: string;

  @ApiProperty()
  catalogue_operation_id!: string;

  @ApiProperty({ type: String, nullable: true })
  intent_id!: string | null;

  @ApiProperty({ type: 'integer' })
  outcome_version!: number;

  @ApiProperty()
  principal_type!: string;

  @ApiProperty({ type: String, nullable: true })
  principal_id!: string | null;

  @ApiProperty({ enum: ['ALLOWED', 'DENIED'] })
  decision!: string;

  @ApiProperty()
  reason_category!: string;

  @ApiProperty({ type: String, nullable: true })
  purpose!: string | null;

  @ApiProperty({ type: String, nullable: true })
  policy_version!: string | null;

  @ApiProperty({ type: String, nullable: true })
  target_ref!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  occurred_at!: string;
}

export class DurableProcessAuditEventsMetaDto {
  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page; null on the last page.',
  })
  next_cursor!: string | null;
}

/** Keyset page returned by GET /audit/events. */
export class DurableProcessAuditEventsPageDto {
  @ApiProperty({ type: [DurableProcessAuditFactDto] })
  data!: DurableProcessAuditFactDto[];

  @ApiProperty({ type: DurableProcessAuditEventsMetaDto })
  meta!: DurableProcessAuditEventsMetaDto;
}

export class DurableProcessAuditDivergenceDto {
  @ApiProperty({
    enum: [
      'ANCHOR_MISSING',
      'MISSING_SEQUENCE',
      'PREV_HASH_MISMATCH',
      'HASH_MISMATCH',
      'BROKEN_CORRECTION_LINK',
      'CHECKPOINT_MISMATCH',
      'SCOPE_MISMATCH',
    ],
  })
  kind!: string;

  @ApiProperty({ description: 'Sequence at which verification first fails' })
  sequence!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  audit_event_id!: string | null;
}

/** Result of GET /platform/audit/integrity. */
export class DurableProcessAuditIntegrityResultDto {
  @ApiProperty()
  verified!: boolean;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  from_sequence!: string;

  @ApiProperty()
  to_sequence!: string;

  @ApiProperty({ type: 'integer' })
  facts_checked!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Hash of the last verified fact; null when verification failed',
  })
  head_hash!: string | null;

  @ApiPropertyOptional({ type: DurableProcessAuditDivergenceDto })
  first_divergence?: DurableProcessAuditDivergenceDto;
}
