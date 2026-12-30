import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../../finance-collection-intent.helper';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../../common/bound-list-cursor.helper';
import { LEDGER_ADJUSTMENT_STATUSES } from '../ledger.constants';

/**
 * Request one exact credit against one obligation (FR-018, US-19.5). A credit
 * is a distinct ledger fact: it never writes the invoice or any payment row.
 */
export class FinanceLedgerCreditRequestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Obligation (invoice) id' })
  @IsUUID()
  obligation_id!: string;

  @ApiProperty({ example: '250.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'Payer the credit is directed to; must equal the obligation payer (an unbound obligation only accepts an unbound credit)',
  })
  @IsOptional()
  @IsUUID()
  payer_ref?: string | null;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiPropertyOptional({
    maxLength: 120,
    nullable: true,
    type: String,
    description:
      'Reference of the issued line or fee this credit corrects; the old invoice and payment stay unchanged',
  })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  correction_of?: string | null;
}

/** Apply or reject a requested credit; the approver is never the requester. */
export class FinanceLedgerAdjustmentDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'Decision intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['apply', 'reject'] })
  @IsIn(['apply', 'reject'])
  decision!: 'apply' | 'reject';
}

export class FinanceLedgerAdjustmentListQueryDto {
  @ApiPropertyOptional({ enum: LEDGER_ADJUSTMENT_STATUSES })
  @IsOptional()
  @IsIn(LEDGER_ADJUSTMENT_STATUSES)
  status?: (typeof LEDGER_ADJUSTMENT_STATUSES)[number];

  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class FinanceLedgerAdjustmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['credit', 'waiver', 'refund', 'reversal'] })
  kind!: 'credit' | 'waiver' | 'refund' | 'reversal';
  @ApiProperty({ enum: ['manual', 'provider', 'credit_note'] }) origin!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  obligation_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  settlement_id!: string | null;
  @ApiProperty({ example: '250.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ enum: LEDGER_ADJUSTMENT_STATUSES }) status!: string;
  @ApiProperty({ nullable: true, type: String }) correction_of!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({
    description:
      'Always false: a credit or reversal is never cash or provider settlement',
  })
  is_payment!: false;
}

export class FinanceLedgerAdjustmentPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [FinanceLedgerAdjustmentResponseDto] })
  data!: FinanceLedgerAdjustmentResponseDto[];
  @ApiProperty({
    nullable: true,
    type: String,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}
