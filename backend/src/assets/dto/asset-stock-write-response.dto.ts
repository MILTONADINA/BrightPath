import { ApiProperty } from '@nestjs/swagger';
import {
  AssetApprovalDeclarationRecordDto,
  AssetPolicyVersionRecordDto,
} from './asset-policy-versions-response.dto';

/**
 * FR-002 / FR-013 / FR-009 / FR-011 / FR-017 write responses
 * (INV-CONTRACT-023): the whole stored row each helper returns plus the
 * replay flag. Decimal columns serialise as exact decimal strings, @db.Date
 * columns (a JS Date) and timestamps as ISO-8601 date-time strings.
 */

/** POST /assets/categories/:id/policy-versions (publishPolicyVersion). */
export class AssetPolicyVersionResultDto {
  @ApiProperty({ type: AssetPolicyVersionRecordDto })
  version!: AssetPolicyVersionRecordDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** POST /assets/classes/:classCode/approval-declarations (declareApprovalWorkflow). */
export class AssetApprovalDeclarationResultDto {
  @ApiProperty({ type: AssetApprovalDeclarationRecordDto })
  declaration!: AssetApprovalDeclarationRecordDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** `stock_corrections` row (approveStockCorrection). */
export class AssetStockCorrectionRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) item_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) variance_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) movement_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** POST /assets/stores/variances/:id/corrections. */
export class AssetStockCorrectionResultDto {
  @ApiProperty({ type: AssetStockCorrectionRowDto })
  correction!: AssetStockCorrectionRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** `stock_movements` row (appendStockMovementAtomic). */
export class AssetStockMovementRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) item_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String }) movement_type!: string;
  @ApiProperty({ type: String }) bucket!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String, nullable: true }) lot!: string | null;
  @ApiProperty({ type: String, nullable: true }) serial!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Calendar date (UTC midnight)',
    nullable: true,
  })
  expiry!: string | null;
  @ApiProperty({ type: String, nullable: true }) source_ref!: string | null;
  @ApiProperty({ type: String, nullable: true })
  destination_ref!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'date-time' }) occurred_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** POST /assets/stores/movements. */
export class AssetStockMovementResultDto {
  @ApiProperty({ type: AssetStockMovementRowDto })
  movement!: AssetStockMovementRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** POST /assets/stores/lots/quarantine-expired (quarantineExpiredLotAtomic). */
export class AssetStockExpiredLotQuarantineResultDto {
  @ApiProperty({
    type: AssetStockMovementRowDto,
    description: 'The ON_HAND TRANSFER_OUT leg',
  })
  out!: AssetStockMovementRowDto;
  @ApiProperty({
    type: AssetStockMovementRowDto,
    nullable: true,
    description: 'The QUARANTINED TRANSFER_IN leg',
  })
  in!: AssetStockMovementRowDto | null;
  @ApiProperty({
    type: String,
    description: 'Exact decimal moved, serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}

/** `stock_reservations` row (applyStockReservation: HOLD, RELEASE and CONSUME). */
export class AssetStockReservationRowDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) item_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({
    type: String,
    description: 'Exact decimal serialised as a JSON string',
  })
  quantity!: string;
  @ApiProperty({ type: String }) unit!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: 'integer' }) state_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resolution_intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true })
  resolution_digest!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resolved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolved_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  consumed_movement_id!: string | null;
}

/** POST /assets/stores/reservations. */
export class AssetStockReservationResultDto {
  @ApiProperty({ type: AssetStockReservationRowDto })
  reservation!: AssetStockReservationRowDto;
  @ApiProperty({
    type: Boolean,
    description: 'True when an earlier intent_id was replayed',
  })
  replayed!: boolean;
}
