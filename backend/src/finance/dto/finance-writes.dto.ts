import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsUUID,
  IsDateString,
  IsIn,
  MaxLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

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

  @ApiProperty({ example: '15000.00', maximum: MONEY_MAX, type: String })
  @IsExactMoney({ min: '0', max: '10000000' })
  amount!: string;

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
  @ApiProperty({
    format: 'uuid',
    description: 'One client-minted UUID per logical invoice creation intent',
  })
  @IsUUID('4')
  clientRequestId!: string;

  @ApiProperty({ example: '100.00', maximum: MONEY_MAX, type: String })
  @IsExactMoney({ min: '0', max: '10000000' })
  amount!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  description!: string;

  @ApiProperty({
    example: '2026-07-15',
    description:
      'Tenant-local calendar day (YYYY-MM-DD). Legacy date-time input is normalized to the tenant timezone before storage.',
  })
  @IsNotEmpty()
  @IsDateString()
  due_date!: string;
}

export const SUBSCRIPTION_PAYMENT_METHODS = [
  'cash',
  'bank',
  'bank_transfer',
  'cheque',
  'card',
  'mpesa',
  'manual_adjustment',
] as const;

/**
 * Record a payment against a subscription invoice (tenant derived from the JWT,
 * invoice asserted in that tenant). Whitelist mirrors the portal body
 * { amount, method, transactionId } — forbidNonWhitelisted rejects anything else.
 */
export class RecordSubscriptionPaymentDto {
  @ApiProperty({ example: '100.00', maximum: MONEY_MAX, type: String })
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({ example: 'mpesa', enum: SUBSCRIPTION_PAYMENT_METHODS })
  @IsNotEmpty()
  @IsString()
  @IsIn(SUBSCRIPTION_PAYMENT_METHODS)
  @MaxLength(50)
  method!: string;

  @ApiProperty({
    description: 'Stable external transaction or client operation id',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  transactionId!: string;
}
