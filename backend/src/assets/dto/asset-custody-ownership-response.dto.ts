import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-007 / FR-008 write responses (INV-CONTRACT-023). Each row is the whole
 * stored Prisma row the transaction helper returns (no select): uuid columns
 * as strings, timestamptz columns as ISO-8601 date-time strings.
 */

/** `asset_custody_handovers` row (executeCustodyHandover). */
export class AssetCustodyHandoverRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: 'integer' }) base_custody_version!: number;
  @ApiProperty({ type: String, format: 'uuid' })
  source_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  destination_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  receiver_ref!: string | null;
  @ApiProperty({ type: String, nullable: true })
  reservation_ref!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** POST /assets/custody-handovers: the handover and whether it was replayed. */
export class AssetCustodyHandoverResultDto {
  @ApiProperty({ type: AssetCustodyHandoverRowDto })
  handover!: AssetCustodyHandoverRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** `asset_ownership_requests` row (executeOwnershipRequest). */
export class AssetOwnershipRequestRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) from_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) to_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** POST /assets/ownership-transfers: the request and whether it was replayed. */
export class AssetOwnershipRequestResultDto {
  @ApiProperty({ type: AssetOwnershipRequestRowDto })
  request!: AssetOwnershipRequestRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** `asset_ownership_transactions` row (executeOwnershipApproval). */
export class AssetOwnershipTransactionRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) request_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) from_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) to_organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: string;
}

/** POST /assets/ownership-transfers/:id/approval: the approved transaction and whether it was replayed. */
export class AssetOwnershipTransactionResultDto {
  @ApiProperty({ type: AssetOwnershipTransactionRowDto })
  transaction!: AssetOwnershipTransactionRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}
