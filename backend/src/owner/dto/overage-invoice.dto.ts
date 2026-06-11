import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
  ArrayMinSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * A single line item on an overage invoice. `amount` is the extended total for
 * the line; all money is stored as Decimal(15,2) on subscription_invoices.
 */
export class OverageInvoiceItemDto {
  @ApiProperty({ description: 'Line item description' })
  @IsString()
  @MaxLength(500)
  description!: string;

  @ApiProperty({ description: 'Quantity', minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  quantity!: number;

  @ApiProperty({ description: 'Unit price', minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unit_price!: number;

  @ApiProperty({ description: 'Extended line total', minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount!: number;
}

/**
 * Body for POST /owner/billing/overage-invoice. `tenantId` is the sub-tenant to
 * bill; it is validated against the owner's network in the service. The owner's
 * own tenant context still comes from the JWT (never trusted from the body).
 */
export class OverageInvoiceDto {
  @ApiPropertyOptional({
    description: 'Sub-tenant to bill (must be in the owner network)',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiProperty({ type: [OverageInvoiceItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OverageInvoiceItemDto)
  items!: OverageInvoiceItemDto[];
}
