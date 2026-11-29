import { ApiProperty } from '@nestjs/swagger';
import { AssetJourneyCustodyMetaDto } from './asj-reports-custody.dto';

/**
 * Feature 58 acquisition, advisory and class-activation responses
 * (INV-CONTRACT-023): each is the whole stored Prisma row the service returns
 * on the first write and on a replay alike. Decimal columns serialise as exact
 * decimal strings and timestamptz columns as ISO-8601 date-time strings.
 */

/** `purchase_commitments` row (AssetJourneyAcquisitionService.recordCommitment). */
export class AssetJourneyCommitmentRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requisition_id!: string;
  @ApiProperty({ type: String }) line_ref!: string;
  @ApiProperty({ type: String }) order_ref!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  amount!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `asset_receipts` row (AssetJourneyAcquisitionService.recordReceipt). */
export class AssetJourneyReceiptRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) commitment_id!: string;
  @ApiProperty({ type: String }) delivery_ref!: string;
  @ApiProperty({ type: String }) order_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) inspected_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) received_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `asset_receipt_lines` row: one accepted, refused or accepted-excess quantity. */
export class AssetJourneyReceiptLineRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) receipt_id!: string;
  @ApiProperty({
    type: String,
    enum: ['ACCEPTED', 'REFUSED', 'ACCEPTED_EXCESS'],
  })
  line_kind!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/**
 * POST /assets/receipts (`receiptView`): the stored receipt and its stored
 * lines, the same on the first write and on a replay; `replayed` is true
 * when an earlier receipt (same intent or same delivery note) is returned.
 */
export class AssetJourneyReceiptResultDto {
  @ApiProperty({ type: AssetJourneyReceiptRowDto })
  receipt!: AssetJourneyReceiptRowDto;
  @ApiProperty({ type: [AssetJourneyReceiptLineRowDto] })
  lines!: AssetJourneyReceiptLineRowDto[];
  @ApiProperty({
    type: Boolean,
    description:
      'True when an earlier receipt is returned (same intent or delivery note)',
  })
  replayed!: boolean;
}

/** `stock_advisories` row (AssetJourneyAdvisoriesService.list). */
export class AssetJourneyAdvisoryRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) item_id!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  threshold!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  observed!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String }) source_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** GET /assets/stores/advisories: a keyset page of advisories (id descending). */
export class AssetJourneyAdvisoryPageDto {
  @ApiProperty({ type: [AssetJourneyAdvisoryRowDto] })
  data!: AssetJourneyAdvisoryRowDto[];
  @ApiProperty({ type: AssetJourneyCustodyMetaDto })
  meta!: AssetJourneyCustodyMetaDto;
}

/** `asset_class_activation_inputs` row (AssetJourneyClassActivationService.record). */
export class AssetJourneyClassActivationRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) asset_category_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) device_network!: string;
  @ApiProperty({ type: 'integer' }) part_lead_time_days!: number;
  @ApiProperty({ type: 'integer' }) maintenance_lead_time_days!: number;
  @ApiProperty({ type: String }) power_environment!: string;
  @ApiProperty({ type: Boolean }) scanner_available!: boolean;
  @ApiProperty({ type: String }) local_unit!: string;
  @ApiProperty({ type: String }) local_currency!: string;
  @ApiProperty({ type: String }) procurement_accounting_ref!: string;
  @ApiProperty({ type: String }) specialist_safety_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
