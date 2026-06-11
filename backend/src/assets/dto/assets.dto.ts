import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsNumber,
  IsInt,
  Min,
  Max,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsDateString,
  IsNotEmpty,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============ ASSET CATEGORIES ============

export class CreateAssetCategoryDto {
  @ApiProperty({ description: 'Category name', example: 'Furniture' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  category_name!: string;

  @ApiPropertyOptional({ description: 'Category description' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateAssetCategoryDto {
  @ApiPropertyOptional({ description: 'Category name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  category_name?: string;

  @ApiPropertyOptional({ description: 'Category description' })
  @IsOptional()
  @IsString()
  description?: string;
}

// ============ ASSETS ============

export class CreateAssetDto {
  @ApiProperty({ description: 'Asset name', example: 'Projector' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  asset_name!: string;

  @ApiPropertyOptional({ description: 'Asset description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Asset code', example: 'AST-001' })
  @IsOptional()
  @IsString()
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Serial number' })
  @IsOptional()
  @IsString()
  serial_number?: string;

  @ApiPropertyOptional({ description: 'Manufacturer' })
  @IsOptional()
  @IsString()
  manufacturer?: string;

  @ApiPropertyOptional({ description: 'Model' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({ description: 'Purchase price', example: 25000 })
  @IsOptional()
  @IsNumber()
  purchase_price?: number;

  @ApiPropertyOptional({ description: 'Current value', example: 20000 })
  @IsOptional()
  @IsNumber()
  current_value?: number;

  @ApiPropertyOptional({ description: 'Location', example: 'Room 201' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'available' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Condition', example: 'good' })
  @IsOptional()
  @IsString()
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

  @ApiPropertyOptional({ description: 'Asset description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Asset code' })
  @IsOptional()
  @IsString()
  asset_code?: string;

  @ApiPropertyOptional({ description: 'Serial number' })
  @IsOptional()
  @IsString()
  serial_number?: string;

  @ApiPropertyOptional({ description: 'Manufacturer' })
  @IsOptional()
  @IsString()
  manufacturer?: string;

  @ApiPropertyOptional({ description: 'Model' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'Purchase date' })
  @IsOptional()
  @IsDateString()
  purchase_date?: string;

  @ApiPropertyOptional({ description: 'Purchase price' })
  @IsOptional()
  @IsNumber()
  purchase_price?: number;

  @ApiPropertyOptional({ description: 'Current value' })
  @IsOptional()
  @IsNumber()
  current_value?: number;

  @ApiPropertyOptional({ description: 'Location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Condition' })
  @IsOptional()
  @IsString()
  condition?: string;
}

// ============ ASSET ASSIGNMENTS ============

export class AssignAssetDto {
  @ApiProperty({ description: 'User ID to assign asset to', format: 'uuid' })
  @IsString()
  @IsNotEmpty()
  assigned_to!: string;

  @ApiPropertyOptional({ description: 'Assignment notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

// ============ ASSET TRANSFERS ============

export class AssetTransferItemDto {
  @ApiProperty({ description: 'Asset ID', format: 'uuid' })
  @IsUUID()
  asset_id!: string;

  @ApiProperty({ description: 'Recipient user ID' })
  @IsString()
  @IsNotEmpty()
  to_user!: string;

  @ApiPropertyOptional({ description: 'New location' })
  @IsOptional()
  @IsString()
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

  @ApiPropertyOptional({ description: 'Quantity on hand', example: 50 })
  @IsOptional()
  @IsNumber()
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measure', example: 'reams' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: 'Unit price', example: 450 })
  @IsOptional()
  @IsNumber()
  unit_price?: number;

  @ApiPropertyOptional({ description: 'Reorder level', example: 10 })
  @IsOptional()
  @IsNumber()
  reorder_level?: number;

  @ApiPropertyOptional({
    description: 'Storage location',
    example: 'Store Room 1',
  })
  @IsOptional()
  @IsString()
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

  @ApiPropertyOptional({ description: 'Quantity on hand' })
  @IsOptional()
  @IsNumber()
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit of measure' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: 'Unit price' })
  @IsOptional()
  @IsNumber()
  unit_price?: number;

  @ApiPropertyOptional({ description: 'Reorder level' })
  @IsOptional()
  @IsNumber()
  reorder_level?: number;

  @ApiPropertyOptional({ description: 'Storage location' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Supplier' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  supplier?: string;
}

// ============ QUERY ============

export class AssetsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by category ID', format: 'uuid' })
  @IsOptional()
  @IsString()
  category_id?: string;

  @ApiPropertyOptional({ description: 'Filter by status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by assigned user' })
  @IsOptional()
  @IsString()
  assigned_to?: string;

  @ApiPropertyOptional({ description: 'Search term' })
  @IsOptional()
  @IsString()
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
