import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 58 disposal-chain responses (INV-CONTRACT-023): the whole stored
 * Prisma row, identical on the first write and on a replay. Decimal columns
 * serialise as exact decimal strings and timestamptz columns as ISO-8601.
 */

/** `asset_disposals` row (writeDisposalRequest). */
export class AssetJourneyDisposalRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: String }) method!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: Boolean }) valuation_reviewed!: boolean;
  @ApiProperty({ type: Boolean }) data_reviewed!: boolean;
  @ApiProperty({ type: Boolean }) safety_reviewed!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewed_by!: string | null;
  @ApiProperty({ type: 'integer' }) base_custody_version!: number;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** `asset_disposal_approvals` row (writeDisposalApproval). */
export class AssetJourneyDisposalApprovalRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) disposal_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approver_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String }) decision!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `asset_disposal_evidence` row (writeDisposalCompletion). */
export class AssetJourneyDisposalEvidenceRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) disposal_id!: string;
  @ApiProperty({ type: String }) evidence_kind!: string;
  @ApiProperty({ type: String }) evidence_ref!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
    nullable: true,
  })
  proceeds_amount!: string | null;
  @ApiProperty({ type: String, nullable: true })
  proceeds_currency!: string | null;
  @ApiProperty({ type: String }) accounting_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `asset_disposal_corrections` row (reversal and forward correction). */
export class AssetJourneyDisposalCorrectionRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) disposal_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String, nullable: true }) classification!: string | null;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
    nullable: true,
  })
  value_amount!: string | null;
  @ApiProperty({ type: String, nullable: true }) value_currency!: string | null;
  @ApiProperty({ type: String }) accounting_ref!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
