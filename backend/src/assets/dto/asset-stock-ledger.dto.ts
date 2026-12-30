import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/** Exact decimal quantity: up to 12 integer and 6 fraction digits, as a string. */
const QUANTITY_PATTERN = /^-?\d{1,12}(\.\d{1,6})?$/;
const NON_NEGATIVE_QUANTITY_PATTERN = /^\d{1,12}(\.\d{1,6})?$/;

/** Movement types a caller may append. ADJUSTMENT only arises from a correction. */
export const ASSET_STOCK_MOVEMENT_TYPES = [
  'RECEIPT',
  'RETURN',
  'ISSUE',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'DISPOSAL',
] as const;
export const ASSET_STOCK_BUCKETS = [
  'ON_HAND',
  'IN_TRANSIT',
  'QUARANTINED',
] as const;

/**
 * FR-009 (BP-BLUEPRINT-0754-001): append one signed movement. The sign must
 * follow the type (receipt, return and transfer-in positive; issue, transfer-out
 * and disposal negative) and the unit must be the item's exact unit.
 * `current_stock`, `tenant_id` and `organization_id` are never accepted.
 */
export class AssetStockMovementDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId!: string;

  @ApiProperty({ enum: ASSET_STOCK_MOVEMENT_TYPES })
  @IsIn(ASSET_STOCK_MOVEMENT_TYPES)
  type!: (typeof ASSET_STOCK_MOVEMENT_TYPES)[number];

  @ApiProperty({ example: '-3', description: 'Signed exact decimal string' })
  @IsString()
  @Matches(QUANTITY_PATTERN)
  quantity!: string;

  @ApiProperty({ example: 'box', description: "The item's exact unit" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  unit!: string;

  @ApiPropertyOptional({ enum: ASSET_STOCK_BUCKETS, default: 'ON_HAND' })
  @IsOptional()
  @IsIn(ASSET_STOCK_BUCKETS)
  bucket?: (typeof ASSET_STOCK_BUCKETS)[number];

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lot?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  serial?: string;

  @ApiPropertyOptional({ example: '2027-06-30' })
  @IsOptional()
  @IsDateString()
  expiry?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  source?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  destination?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/**
 * FR-012 (BP-BLUEPRINT-0764-001 lot expiry): move the whole on-hand quantity of
 * one expired lot into QUARANTINED. The quantity and expiry are read from the
 * ledger, never accepted from the caller.
 */
export class AssetStockExpiredLotQuarantineDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lot!: string;

  @ApiProperty({ example: 'box', description: "The item's exact unit" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  unit!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export const ASSET_STOCK_RESERVATION_ACTIONS = [
  'HOLD',
  'RELEASE',
  'CONSUME',
] as const;

/**
 * FR-009/FR-017: hold, release or consume a reservation. A HOLD names the item
 * and an exact positive quantity; a RELEASE or CONSUME names the reservation and
 * the state_version the caller observed (compare-and-set).
 */
export class AssetStockReservationDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ASSET_STOCK_RESERVATION_ACTIONS })
  @IsIn(ASSET_STOCK_RESERVATION_ACTIONS)
  action!: (typeof ASSET_STOCK_RESERVATION_ACTIONS)[number];

  @ApiPropertyOptional({ format: 'uuid', description: 'Required for HOLD' })
  @ValidateIf((o: AssetStockReservationDto) => o.action === 'HOLD')
  @IsUUID()
  itemId?: string;

  @ApiPropertyOptional({ example: '4', description: 'Required for HOLD' })
  @ValidateIf((o: AssetStockReservationDto) => o.action === 'HOLD')
  @IsString()
  @Matches(NON_NEGATIVE_QUANTITY_PATTERN)
  quantity?: string;

  @ApiPropertyOptional({ description: 'Required for HOLD' })
  @ValidateIf((o: AssetStockReservationDto) => o.action === 'HOLD')
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  unit?: string;

  @ApiPropertyOptional({ maxLength: 500, description: 'Required for HOLD' })
  @ValidateIf((o: AssetStockReservationDto) => o.action === 'HOLD')
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required for RELEASE and CONSUME',
  })
  @ValidateIf((o: AssetStockReservationDto) => o.action !== 'HOLD')
  @IsUUID()
  reservationId?: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    example: 1,
    description: 'state_version the caller observed (RELEASE and CONSUME)',
  })
  @ValidateIf((o: AssetStockReservationDto) => o.action !== 'HOLD')
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expectedStateVersion?: number;
}

/** FR-011: record a physical count. It never changes on-hand. */
export class AssetStockCountDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId!: string;

  @ApiProperty({
    example: '12',
    description: 'Counted quantity, exact decimal',
  })
  @IsString()
  @Matches(NON_NEGATIVE_QUANTITY_PATTERN)
  countedQuantity!: string;

  @ApiProperty({ example: 'box', description: "The item's exact unit" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  unit!: string;
}

/** FR-011: the authorized correction of one variance, by an independent approver. */
export class AssetStockCorrectionDto {
  @ApiProperty({ format: 'uuid', description: 'Stable operation id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** FR-012: classify a stock item; an unclassified item fails closed. */
export class AssetStockItemClassDto {
  @ApiProperty({
    enum: ['ORDINARY_FURNITURE', 'MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS'],
  })
  @IsIn(['ORDINARY_FURNITURE', 'MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS'])
  classCode!: string;
}

export class AssetStockBalanceDto {
  @ApiProperty({ format: 'uuid' })
  item_id!: string;

  @ApiProperty({ example: 'box' })
  unit!: string;

  @ApiProperty({ example: '7' })
  on_hand!: string;

  @ApiProperty({ example: '0' })
  in_transit!: string;

  @ApiProperty({ example: '0' })
  quarantined!: string;

  @ApiProperty({ example: '2', description: 'Sum of HELD reservations' })
  committed!: string;

  @ApiProperty({ example: '5', description: 'on_hand minus committed' })
  available!: string;
}
