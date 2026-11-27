import { ApiProperty } from '@nestjs/swagger';

/**
 * One audit fact as returned by GET /audit-logs. Metadata only: the select in
 * audit-search.service.ts (AUDIT_SEARCH_SELECT) never carries changes, ip or
 * user agent, so they are absent here by design.
 */
export class AuditSearchItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  school_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  user_id!: string | null;

  @ApiProperty()
  action!: string;

  @ApiProperty()
  resource_type!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resource_id!: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class AuditSearchMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque cursor for the next page; null on the last page.',
  })
  nextCursor!: string | null;
}

/** The keyset page returned by GET /audit-logs. */
export class AuditSearchResponseDto {
  @ApiProperty({ type: [AuditSearchItemDto] })
  data!: AuditSearchItemDto[];

  @ApiProperty({ type: AuditSearchMetaDto })
  meta!: AuditSearchMetaDto;
}
