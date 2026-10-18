import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const TAX_TYPES = ['vat', 'sales', 'gst', 'custom'] as const;
export type TaxType = (typeof TAX_TYPES)[number];

/**
 * Body for POST /organization/tax-config. The owner billing screen posts the
 * subscription-invoice tax settings; they are persisted under
 * `tenants.settings.taxConfig`. Tenant scoping is enforced server-side (JWT) —
 * never trusted from the body.
 */
export class SaveTaxConfigDto {
  @ApiProperty({
    description: 'Whether tax is applied to subscription invoices',
  })
  @IsBoolean()
  enabled!: boolean;

  @ApiProperty({ enum: TAX_TYPES, description: 'Tax type' })
  @IsIn(TAX_TYPES)
  type!: TaxType;

  @ApiProperty({
    description: 'Tax rate percentage (0-100)',
    minimum: 0,
    maximum: 100,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  rate!: number;

  @ApiProperty({
    description: 'Whether the displayed price already includes tax',
  })
  @IsBoolean()
  includedInPrice!: boolean;

  @ApiPropertyOptional({
    description: 'Tax registration number (KRA PIN / Tax ID)',
  })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  taxNumber?: string;

  @ApiProperty({ description: 'Show the tax breakdown on invoices' })
  @IsBoolean()
  displayOnInvoice!: boolean;
}
