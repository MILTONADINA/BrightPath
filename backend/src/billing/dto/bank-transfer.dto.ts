import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsCanonicalCurrencyCode } from '../../common/canonical-currency.decorator';

// Shared monetary cap mirroring finance-writes.dto.ts (MONEY_MAX). amount is
// stored as Decimal(15,2); without an upper bound an oversized value passes
// validation then overflows the column → unhandled 500 instead of a clean 400.
const MONEY_MAX = 10_000_000;

/** Optional status filter for the bank-transfer review list. */
export class ListBankTransfersQueryDto {
  @ApiPropertyOptional({ description: 'Filter by request status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Last payment id from the prior page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;

  @ApiPropertyOptional({ description: 'Reference or invoice number search' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

/** Verify / reject a bank-transfer request; optional reviewer notes. */
export class VerifyBankTransferDto {
  @ApiPropertyOptional({ description: 'Reviewer notes' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/**
 * Append-only payment audit event written after a bank-transfer review.
 * Money is validated as a number then stored as Decimal(15,2); tenant_id +
 * created_by come from the JWT, never the body.
 */
export class CreatePaymentEventDto {
  @ApiProperty({ description: 'e.g. subscription' })
  @IsString()
  @MaxLength(50)
  payment_type!: string;

  @ApiProperty({ description: 'e.g. bank_transfer' })
  @IsString()
  @MaxLength(50)
  payment_method!: string;

  @ApiProperty({
    description: 'Exact decimal amount (>= 0)',
    maximum: MONEY_MAX,
    example: '100.00',
    type: String,
  })
  @IsExactMoney({ min: '0', max: '10000000' })
  amount!: string;

  @ApiProperty({ description: 'ISO currency code' })
  @IsCanonicalCurrencyCode()
  currency!: string;

  @ApiProperty({ enum: ['completed', 'failed', 'pending'] })
  @IsString()
  @IsIn(['completed', 'failed', 'pending'])
  status!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  transaction_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
