import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Allow,
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

export class CreateStoreTransactionDto {
  // FR-010 (BP-BLUEPRINT-0754-001): the movement's stable operation identity.
  // Replays of one intent return the committed movement; it is never inferred
  // from the free-text reference.
  @ApiProperty({
    description: 'Client operation id (one movement per intent)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Store item ID', format: 'uuid' })
  @IsUUID()
  item_id!: string;

  @ApiProperty({
    description: 'Transaction type',
    enum: ['stock_in', 'stock_out'],
  })
  @IsIn(['stock_in', 'stock_out'])
  type!: 'stock_in' | 'stock_out';

  // A movement is never zero (stock_movements_quantity_nonzero_check).
  @ApiProperty({ description: 'Quantity moved', example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity!: number;

  @ApiPropertyOptional({ description: 'Reason', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;

  @ApiPropertyOptional({ description: 'Reference', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reference?: string;
}

/**
 * FR-009/FR-011: `current_quantity` (and its inventory twin `current_stock`) is
 * a projection of the stock ledger, never a writable balance. Both fields are
 * declared only so the request reaches the typed refusal
 * STOCK.PROJECTION.READ_ONLY (422) instead of a generic whitelist 400; any
 * value, including none, is refused. Stock changes are signed movements
 * (POST /assets/stores/transactions or the ledger routes); count differences go
 * through a count, variance and authorized correction.
 */
export class UpdateStoreItemDto {
  @ApiPropertyOptional({
    description:
      'Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)',
    deprecated: true,
    nullable: true,
  })
  @IsOptional()
  @Allow()
  current_quantity?: unknown;

  @ApiPropertyOptional({
    description:
      'Refused: on-hand is a ledger projection (STOCK.PROJECTION.READ_ONLY)',
    deprecated: true,
    nullable: true,
  })
  @IsOptional()
  @Allow()
  current_stock?: unknown;
}

/** FR-012: a completed disposal whose current asset row contradicts it. */
export class DisposedVerifyMismatchDto {
  @ApiProperty({ enum: ['DISPOSED_VERIFY'], example: 'DISPOSED_VERIFY' })
  flag!: 'DISPOSED_VERIFY';

  @ApiProperty({ format: 'uuid', description: 'Completed (DISPOSED) disposal' })
  disposal_id!: string;

  @ApiProperty({ format: 'uuid' })
  asset_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf of the asset' })
  organization_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Current asset status contradicting the disposal',
    example: 'available',
  })
  current_status!: string | null;
}

/** Result of one stock projection reconciliation run (FR-009). */
export class AssetStockReconciliationResultDto {
  @ApiProperty({ format: 'uuid', description: 'Operation id of the run' })
  operation_id!: string;

  @ApiProperty({ description: 'Store items compared', example: 120 })
  items_checked!: number;

  @ApiProperty({
    description: 'Items whose projection differs from the ledger sum',
    example: 0,
  })
  mismatches!: number;

  @ApiProperty({ description: 'projection_rebuild_seconds', example: 0.42 })
  seconds!: number;

  @ApiProperty({
    description:
      'False when the run stopped at its item ceiling, or the disposal restore check at its scope ceiling; past its row or report ceiling that check fails with 413',
  })
  complete!: boolean;

  @ApiProperty({
    type: [DisposedVerifyMismatchDto],
    required: false,
    maxItems: 100,
    description:
      'FR-012 backup-restore check (admin trigger only): disposed assets whose current row is not disposed. Read-only; never restores availability.',
  })
  disposed_verify?: DisposedVerifyMismatchDto[];
}

export class ProcessRequisitionDto {
  @ApiProperty({
    description: 'New requisition status',
    enum: ['approved', 'rejected', 'fulfilled'],
  })
  @IsIn(['approved', 'rejected', 'fulfilled'])
  status!: 'approved' | 'rejected' | 'fulfilled';
}
