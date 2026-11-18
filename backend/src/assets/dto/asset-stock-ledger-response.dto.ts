import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';

/**
 * FR-011 / FR-012 write responses as the service returns them. Decimal
 * columns serialise as exact decimal strings; timestamps as ISO-8601.
 */
export class AssetStockCountRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({
    type: String,
    example: '12',
    description: 'Decimal(18,6) serialised as a JSON string',
  })
  counted_quantity!: Prisma.Decimal;
  @ApiProperty({
    type: String,
    example: '10',
    description: 'Decimal(18,6) serialised as a JSON string',
  })
  expected_on_hand!: Prisma.Decimal;
  @ApiProperty() unit!: string;
  @ApiProperty({ format: 'uuid' }) counted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) counted_at!: Date;
}

export class AssetStockCountVarianceRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty({ format: 'uuid' }) count_id!: string;
  @ApiProperty({
    type: String,
    example: '2',
    description: 'Signed Decimal(18,6) serialised as a JSON string',
  })
  variance_quantity!: Prisma.Decimal;
  @ApiProperty() unit!: string;
  @ApiProperty({ format: 'uuid' }) opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AssetStockCountResultDto {
  @ApiProperty({ type: AssetStockCountRowDto }) count!: AssetStockCountRowDto;
  @ApiProperty({
    type: AssetStockCountVarianceRowDto,
    nullable: true,
    description: 'Null when the count matches the ledger',
  })
  variance!: AssetStockCountVarianceRowDto | null;
  @ApiProperty({ description: 'True when an earlier intent_id was replayed' })
  replayed!: boolean;
}

export class AssetStockItemClassResultDto {
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty() asset_class_code!: string;
}
