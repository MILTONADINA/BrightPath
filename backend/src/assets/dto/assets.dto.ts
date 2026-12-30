import {
  ApiHideProperty,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsDateString,
  IsNotEmpty,
  MaxLength,
  IsIn,
  Matches,
  ValidateIf,
  ValidateNested,
  registerDecorator,
  type ValidationOptions,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { ASSET_CLASS_CODES } from '../asset-class-enablement.helper';

/** FR-015: money carries a canonical ISO-4217 code on the same row. */
export const ISO_4217_CODE = /^[A-Z]{3}$/;
/** Validate the currency whenever either side of the money pair is sent. */
const moneyOrCurrencySent = (o: {
  purchase_price?: unknown;
  purchase_currency?: unknown;
}) => o.purchase_price !== undefined || o.purchase_currency !== undefined;

/** Typed constraint name for a key that only an append-only version may change. */
export const ASSET_CONDITION_APPEND_ONLY = 'ASSET.CONDITION.APPEND_ONLY';

/**
 * FR-004: refuses the decorated key whenever it is present (any value,
 * including null), so PATCH /assets/:id can never overwrite condition or
 * location in place. The 400 names the constraint ASSET.CONDITION.APPEND_ONLY.
 */
export function RefusedAppendOnlyAssetField(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: ASSET_CONDITION_APPEND_ONLY,
      target: target.constructor,
      propertyName: String(propertyName),
      options: {
        message: `${ASSET_CONDITION_APPEND_ONLY}: $property changes only through POST /assets/:id/condition-events`,
        ...options,
      },
      validator: {
        validate: (value: unknown) => value === undefined,
      },
    });
  };
}

// ============ ASSET CATEGORIES ============

export class CreateAssetCategoryDto {
  @ApiProperty({ description: 'Category name', example: 'Furniture' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  category_name!: string;

  @ApiPropertyOptional({ description: 'Category description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // FR-001 (BP-BLUEPRINT-0749-001): the closed class this category belongs to.
  // A specialist class is refused at the service with ASSET.CLASS.NOT_ENABLED.
  @ApiPropertyOptional({
    description: 'Asset class (closed vocabulary)',
    enum: ASSET_CLASS_CODES,
  })
  @IsOptional()
  @IsIn(ASSET_CLASS_CODES)
  asset_class_code?: string;

  // FR-003 (BP-BLUEPRINT-0750-001): the policy an operation needs. Optional at
  // create; a value left unset denies the operation (ASSET.POLICY.INCOMPLETE).
  @ApiPropertyOptional({ description: 'Unit of measure', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  measure_unit?: string;

  @ApiPropertyOptional({ description: 'ISO-4217 valuation currency' })
  @IsOptional()
  @Matches(ISO_4217_CODE, { message: 'valuation_currency must be ISO-4217' })
  valuation_currency?: string;

  @ApiPropertyOptional({ description: 'Maintenance / inspection rule' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  maintenance_rule?: string;

  @ApiPropertyOptional({ description: 'Data classification of the category' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  data_class?: string;

  @ApiPropertyOptional({ description: 'Effective window start (date)' })
  @IsOptional()
  @IsDateString()
  effective_from?: string;

  @ApiPropertyOptional({ description: 'Effective window end (exclusive date)' })
  @IsOptional()
  @IsDateString()
  effective_to?: string;
}

export class UpdateAssetCategoryDto {
  @ApiPropertyOptional({ description: 'Category name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  category_name?: string;

  @ApiPropertyOptional({ description: 'Category description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // FR-001: changing a category's class is subject to the same enablement check.
  @ApiPropertyOptional({
    description: 'Asset class (closed vocabulary)',
    enum: ASSET_CLASS_CODES,
  })
  @IsOptional()
  @IsIn(ASSET_CLASS_CODES)
  asset_class_code?: string;

  // FR-003: the same policy fields as create (see CreateAssetCategoryDto).
  @ApiPropertyOptional({ description: 'Unit of measure', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  measure_unit?: string;

  @ApiPropertyOptional({ description: 'ISO-4217 valuation currency' })
  @IsOptional()
  @Matches(ISO_4217_CODE, { message: 'valuation_currency must be ISO-4217' })
  valuation_currency?: string;

  @ApiPropertyOptional({ description: 'Maintenance / inspection rule' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  maintenance_rule?: string;

  @ApiPropertyOptional({ description: 'Data classification of the category' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  data_class?: string;

  @ApiPropertyOptional({ description: 'Effective window start (date)' })
  @IsOptional()
  @IsDateString()
  effective_from?: string;

  @ApiPropertyOptional({ description: 'Effective window end (exclusive date)' })
  @IsOptional()
  @IsDateString()
  effective_to?: string;
}

// ============ ASSETS ============

export class CreateAssetDto {
  @ApiProperty({ description: 'Asset name', example: 'Projector' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  asset_name!: string;

  @ApiPropertyOptional({ description: 'Asset description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Asset code',
    example: 'AST-001',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Serial number', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  serial_number?: string;

  // FR-004 (BP-BLUEPRINT-0751-001): barcode is part of the school-scoped
  // identity; a conflicting barcode in the same school is refused, not merged.
  @ApiPropertyOptional({
    description: 'Barcode (unique within the school)',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  barcode?: string;

  @ApiPropertyOptional({ description: 'Manufacturer', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  manufacturer?: string;

  @ApiPropertyOptional({ description: 'Model', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  model?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  // R14-07 (sweep): purchase_price is non-negative money; a negative value
  // corrupts asset-value rollups. FR-005 (BP-BLUEPRINT-0751-001): carrying value
  // is derived from transactions, so current_value is NOT a request property.
  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    example: '25000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  purchase_price?: string;

  // FR-015 (BP-BLUEPRINT-0751-001): a price without its canonical currency is
  // refused at the ValidationPipe; the currency is never defaulted.
  @ApiPropertyOptional({
    description: 'ISO-4217 currency code of purchase_price',
    example: 'USD',
    maxLength: 3,
  })
  @ValidateIf(moneyOrCurrencySent)
  @Matches(ISO_4217_CODE, { message: 'purchase_currency must be ISO-4217' })
  purchase_currency?: string;

  // The assets table has a supplier VarChar(255) column (schema.prisma); the
  // edit form round-trips an existing asset's supplier value, so the DTO must
  // accept it or forbidNonWhitelisted 400s the save.
  @ApiPropertyOptional({ description: 'Supplier', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplier?: string;

  @ApiPropertyOptional({
    description: 'Location',
    example: 'Room 201',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({
    description: 'Status',
    example: 'available',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Condition',
    example: 'good',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Asset category ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  asset_category_id?: string;

  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class UpdateAssetDto {
  @ApiPropertyOptional({ description: 'Asset name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  asset_name?: string;

  @ApiPropertyOptional({ description: 'Asset description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Asset code', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Serial number', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  serial_number?: string;

  // FR-004 (BP-BLUEPRINT-0751-001): barcode is part of the school-scoped
  // identity; a conflicting barcode in the same school is refused, not merged.
  @ApiPropertyOptional({
    description: 'Barcode (unique within the school)',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  barcode?: string;

  @ApiPropertyOptional({ description: 'Manufacturer', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  manufacturer?: string;

  @ApiPropertyOptional({ description: 'Model', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  model?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  // R14-07 (sweep): mirror CreateAssetDto money bounds on update.
  @ApiPropertyOptional({
    description: 'Exact decimal purchase price',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  purchase_price?: string;

  // FR-015: the currency travels with the price; see CreateAssetDto.
  @ApiPropertyOptional({
    description: 'ISO-4217 currency code of purchase_price',
    maxLength: 3,
  })
  @ValidateIf(moneyOrCurrencySent)
  @Matches(ISO_4217_CODE, { message: 'purchase_currency must be ISO-4217' })
  purchase_currency?: string;

  // Mirror CreateAssetDto: the edit form re-submits an asset's supplier value.
  @ApiPropertyOptional({ description: 'Supplier', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplier?: string;

  // FR-004 (BP-BLUEPRINT-0751-001): location changes only by appending a
  // version (POST /assets/:id/condition-events). Sending it here is refused
  // with the typed constraint ASSET.CONDITION.APPEND_ONLY.
  @ApiHideProperty()
  @RefusedAppendOnlyAssetField()
  location?: never;

  @ApiPropertyOptional({ description: 'Status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  // FR-004: condition is versioned the same way as location (see above).
  @ApiHideProperty()
  @RefusedAppendOnlyAssetField()
  condition?: never;

  // Mirror CreateAssetDto: the edit form re-submits the asset's category /
  // organization FK. Without these the global forbidNonWhitelisted pipe 400s
  // any edit of a categorized asset. assets.service.update re-validates both
  // FKs are in the caller's tenant before the row references them.
  @ApiPropertyOptional({ description: 'Asset category ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  asset_category_id?: string;

  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

// ============ ASSET ASSIGNMENTS ============

export class AssignAssetDto {
  @ApiProperty({ description: 'User ID to assign asset to', format: 'uuid' })
  @IsUUID()
  assigned_to!: string;

  @ApiPropertyOptional({ description: 'Assignment notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

// ============ ASSET TRANSFERS ============

export class AssetTransferItemDto {
  @ApiProperty({ description: 'Asset ID', format: 'uuid' })
  @IsUUID()
  asset_id!: string;

  @ApiProperty({ description: 'Recipient user ID', format: 'uuid' })
  @IsUUID()
  to_user!: string;

  @ApiPropertyOptional({ description: 'New location', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  to_location?: string;
}

export class TransferAssetsDto {
  // F-020: cap the batch so one request cannot run thousands of per-row
  // findFirst+update queries inside a single transaction; require at least one.
  @ApiProperty({
    description: 'Array of transfer items (1..100)',
    type: [AssetTransferItemDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100, { message: 'transfers cannot exceed 100 items' })
  @ValidateNested({ each: true })
  @Type(() => AssetTransferItemDto)
  transfers!: AssetTransferItemDto[];
}

// ============ INVENTORY ITEMS ============

export class CreateInventoryItemDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'School (organization) the item belongs to. Required unless the caller or tenant has exactly one school.',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ description: 'Item name', example: 'A4 Printer Paper' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  item_name!: string;

  @ApiPropertyOptional({ description: 'Item code', example: 'INV-001' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  item_code?: string;

  @ApiPropertyOptional({ description: 'Category', example: 'Stationery' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  category?: string;

  // R14-07: quantity/reorder_level are stock counts (whole, non-negative) and
  // unit_price is non-negative money; a negative value corrupts stock-level math
  // and unit_price*quantity rollups. Bound them with @Min(0)/@IsInt/@Max.
  @ApiPropertyOptional({ description: 'Quantity on hand', example: 50 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  quantity?: number;

  @ApiPropertyOptional({
    description: 'Unit of measure',
    example: 'reams',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal unit price',
    example: '450.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  unit_price?: string;

  @ApiPropertyOptional({ description: 'Reorder level', example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  reorder_level?: number;

  @ApiPropertyOptional({
    maxLength: 255,
    description: 'Storage location',
    example: 'Store Room 1',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Supplier', example: 'Text Book Centre' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplier?: string;
}

export class UpdateInventoryItemDto {
  @ApiPropertyOptional({ description: 'Item name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  item_name?: string;

  @ApiPropertyOptional({ description: 'Item code' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  item_code?: string;

  @ApiPropertyOptional({ description: 'Category' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  category?: string;

  // R14-07: mirror CreateInventoryItemDto bounds so an update cannot persist a
  // negative quantity/unit_price/reorder_level.
  @ApiPropertyOptional({ description: 'Quantity on hand' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measure', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal unit price',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  unit_price?: string;

  @ApiPropertyOptional({ description: 'Reorder level' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  reorder_level?: number;

  @ApiPropertyOptional({ description: 'Storage location', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Supplier' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplier?: string;
}

// ============ QUERY ============

export class AssetsQueryDto {
  // UUID FK columns (asset_category_id / assigned_to) — validate as UUID so a
  // malformed filter returns 400 instead of 500ing in the Prisma where clause.
  @ApiPropertyOptional({ description: 'Filter by category ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  category_id?: string;

  @ApiPropertyOptional({ description: 'Filter by status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter by assigned user',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  assigned_to?: string;

  @ApiPropertyOptional({ description: 'Search term', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  // F-021: validate page/limit as bounded integers. `limit=abc` (NaN) and
  // `limit=-5` (out of range) are now rejected by the ValidationPipe with a
  // 400 instead of flowing through to Prisma as `take: NaN` (→ a 500 that
  // leaked the raw query) or `take: -5` (→ a wrong hasNextPage).
  @ApiPropertyOptional({ description: 'Page number', example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Results per page',
    example: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
