import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of GET /platform/transfer-requests. Every row states the
 * tenant that owns the request, because the review route
 * (POST /platform/transfer-requests/:id/review) is tenant-predicated: an
 * operator must be able to name `tenant_id` back from the row it reviewed.
 * `@db.Date` columns serialize as an ISO-8601 timestamp, not a bare date.
 */
export class PlatformTransferRequestPrincipalResponseDto {
  @ApiProperty()
  full_name!: string;

  @ApiProperty()
  email!: string;
}

export class PlatformTransferRequestRowResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Tenant that owns the request; the review route requires it back so the lookup is predicated on { id, tenant_id }',
  })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty({ format: 'uuid' })
  from_principal_id!: string;

  @ApiProperty({ format: 'uuid' })
  to_principal_id!: string;

  @ApiProperty({ type: PlatformTransferRequestPrincipalResponseDto })
  from_principal!: PlatformTransferRequestPrincipalResponseDto;

  @ApiProperty({ type: PlatformTransferRequestPrincipalResponseDto })
  to_principal!: PlatformTransferRequestPrincipalResponseDto;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  effective_date!: string;

  @ApiProperty({ example: 'pending', nullable: true, type: String })
  status!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  approved_by!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  approved_at!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  created_at!: string | null;
}

export class PlatformTransferRequestPageMetaResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  total!: number;

  @ApiProperty({ type: Number, minimum: 1 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class PlatformTransferRequestPageResponseDto {
  @ApiProperty({ type: [PlatformTransferRequestRowResponseDto] })
  data!: PlatformTransferRequestRowResponseDto[];

  @ApiProperty({ type: PlatformTransferRequestPageMetaResponseDto })
  meta!: PlatformTransferRequestPageMetaResponseDto;
}
