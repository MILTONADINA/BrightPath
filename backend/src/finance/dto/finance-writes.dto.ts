import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsBoolean,
  IsUUID,
  IsDateString,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

// Shared monetary cap mirroring create-invoice.dto.ts / create-payment.dto.ts
// (MONEY_MAX). These amounts feed fee/invoice ledger rows; without an upper
// bound + 2-decimal-place cap a 1e308 or sub-cent value corrupts the ledger.
const MONEY_MAX = 10_000_000;

/** Create a fee profile (tenant derived from the JWT, not the body). */
export class CreateFeeProfileDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ example: 15000, maximum: MONEY_MAX })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONEY_MAX, { message: 'amount cannot exceed 10,000,000' })
  amount!: number; // justified: INV-MONEY-002 — stored only in fee_profiles.fee_structures JSON; no Decimal binding or arithmetic.

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_mandatory?: boolean;

  @ApiPropertyOptional({ description: 'School/organization id' })
  @IsOptional()
  @IsUUID()
  school_id?: string;
}

/** Generate a subscription invoice for a tenant (platform admin). */
export class CreateTenantInvoiceDto {
  @ApiProperty({ example: 100, maximum: MONEY_MAX })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONEY_MAX, { message: 'amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  description!: string;

  @ApiProperty({ example: '2026-07-15' })
  @IsNotEmpty()
  @IsDateString()
  due_date!: string;
}

/**
 * Record a payment against a subscription invoice (tenant derived from the JWT,
 * invoice asserted in that tenant). Whitelist mirrors the portal body
 * { amount, method, transactionId } — forbidNonWhitelisted rejects anything else.
 */
export class RecordSubscriptionPaymentDto {
  @ApiProperty({ example: 100, maximum: MONEY_MAX })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'amount must be greater than zero' })
  @Max(MONEY_MAX, { message: 'amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiProperty({ example: 'mpesa' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  method!: string;

  @ApiPropertyOptional({ description: 'External transaction / reference id' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  transactionId?: string;
}
