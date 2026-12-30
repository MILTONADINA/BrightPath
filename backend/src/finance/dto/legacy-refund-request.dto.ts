import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { FINANCE_CURRENCY_PATTERN } from '../../finance-collection/finance-collection-intent.helper';

/**
 * FR-028/FR-029 legacy refund request adapter.
 *
 * The legacy body identified a `payments` row; the ledger refund identifies one
 * concluded `collection_settlements` row. The adapter is a CLOSED whitelist:
 * the global whitelist + forbidNonWhitelisted pipe rejects any other field, so
 * no client value can masquerade as a settlement id, actor, organization or
 * server-derived amount. `currency` is accepted only to be checked against the
 * source settlement's own currency; the ledger is always sent that currency.
 */
const REFUND_METHODS = [
  'mpesa',
  'bank_transfer',
  'cash',
  'credit_note',
] as const;

export class LegacyRefundRequestDto {
  // @IsUUID() is enforced as in the released CreateRefundDto/CreateFullRefundDto,
  // which published no format; keep the released schema (INV-CONTRACT-032).
  @ApiProperty({ description: 'UUID of the legacy payment' })
  @IsNotEmpty()
  @IsUUID()
  payment_id!: string;

  @ApiProperty({ example: '5000.00', type: String })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({ minLength: 5, maxLength: 500 })
  @IsNotEmpty()
  @IsString()
  @MinLength(5, { message: 'Reason must be at least 5 characters' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason!: string;

  @ApiPropertyOptional({
    enum: REFUND_METHODS,
    description:
      'Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations',
  })
  @IsOptional()
  @IsString()
  @IsIn(REFUND_METHODS)
  refund_method?: string;

  @ApiPropertyOptional({
    minLength: 3,
    maxLength: 3,
    description:
      'Optional client currency; refused when it is not the source settlement currency',
  })
  @IsOptional()
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Bank destination reference; required for a bank refund',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  destination_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Cash payout custody evidence; required for a cash refund',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  custody_evidence_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Supporting evidence reference held by the school',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;
}

/** Full refund: the amount is server-computed headroom; no client amount. */
export class LegacyFullRefundRequestDto {
  // @IsUUID() is enforced as in the released CreateRefundDto/CreateFullRefundDto,
  // which published no format; keep the released schema (INV-CONTRACT-032).
  @ApiProperty({ description: 'UUID of the legacy payment' })
  @IsNotEmpty()
  @IsUUID()
  payment_id!: string;

  @ApiProperty({ minLength: 5, maxLength: 500 })
  @IsNotEmpty()
  @IsString()
  @MinLength(5, { message: 'Reason must be at least 5 characters' })
  @MaxLength(500, { message: 'Reason cannot exceed 500 characters' })
  reason!: string;

  @ApiPropertyOptional({
    enum: REFUND_METHODS,
    description:
      'Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations',
  })
  @IsOptional()
  @IsString()
  @IsIn(REFUND_METHODS)
  refund_method?: string;

  @ApiPropertyOptional({
    minLength: 3,
    maxLength: 3,
    description:
      'Optional client currency; refused when it is not the source settlement currency',
  })
  @IsOptional()
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Bank destination reference; required for a bank refund',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  destination_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Cash payout custody evidence; required for a cash refund',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  custody_evidence_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Supporting evidence reference held by the school',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;
}

/** The one shape the adapter reads from either legacy body. */
export type LegacyRefundBody =
  LegacyRefundRequestDto | LegacyFullRefundRequestDto;
