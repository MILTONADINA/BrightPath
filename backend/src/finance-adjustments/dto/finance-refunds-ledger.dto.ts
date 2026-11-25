import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../../finance-collection/finance-collection-intent.helper';
import { FinanceLedgerUnwindLineDto } from '../../finance-collection/ledger/dto/ledger-reversal.dto';
import { LEDGER_ADJUSTMENT_STATUSES } from '../../finance-collection/ledger/ledger.constants';

/** FR-029 V1 destination vocabulary: the closed set cash | bank. */
export const REFUND_DESTINATIONS = ['cash', 'bank'] as const;
export type RefundDestination = (typeof REFUND_DESTINATIONS)[number];

/**
 * FR-029 / BP-PAYMENT-REFUND-001: request one exact refund of one conclusively
 * settled source. The destination is part of the request, not the decision:
 * a cash refund names its payout custody evidence and a bank refund names the
 * destination reference, so the approver can never invent where the value
 * went. `provider_account` and `credit_note` are refused until a provider
 * refund operation or a production-reachable credit redemption path exists.
 */
export class FinanceLedgerRefundRequestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Conclusively settled source settlement id',
  })
  @IsUUID()
  settlement_id!: string;

  @ApiProperty({ example: '120.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({
    enum: REFUND_DESTINATIONS,
    description:
      'Where the refunded value goes: cash over the counter or a bank account',
  })
  @IsIn(REFUND_DESTINATIONS)
  destination_kind!: RefundDestination;

  @ApiPropertyOptional({
    maxLength: 200,
    description:
      'Bank destination reference; required when destination_kind is bank',
  })
  @ValidateIf(
    (dto: FinanceLedgerRefundRequestDto) => dto.destination_kind === 'bank',
  )
  @IsString()
  @Length(1, 200)
  destination_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description:
      'Cash payout custody evidence (who paid out, when); required when destination_kind is cash',
  })
  @ValidateIf(
    (dto: FinanceLedgerRefundRequestDto) => dto.destination_kind === 'cash',
  )
  @IsString()
  @Length(1, 200)
  custody_evidence_ref?: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description:
      'Supporting evidence reference held by the school (never personal data)',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;

  @ApiPropertyOptional({
    type: [FinanceLedgerUnwindLineDto],
    maxItems: 20,
    description:
      'Allocations to unwind on approval; required to cover any amount beyond the unallocated value',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FinanceLedgerUnwindLineDto)
  unwind?: FinanceLedgerUnwindLineDto[];
}

/** Apply or reject one requested refund; the approver is never the requester. */
export class FinanceLedgerRefundDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'Decision intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['apply', 'reject'] })
  @IsIn(['apply', 'reject'])
  decision!: 'apply' | 'reject';
}

export class FinanceLedgerRefundListQueryDto {
  @ApiPropertyOptional({ enum: LEDGER_ADJUSTMENT_STATUSES })
  @IsOptional()
  @IsIn(LEDGER_ADJUSTMENT_STATUSES)
  status?: (typeof LEDGER_ADJUSTMENT_STATUSES)[number];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Opaque cursor (last id)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** One appended refund fact; never cash, never provider settlement. */
export class FinanceLedgerRefundResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['refund'] }) kind!: 'refund';
  @ApiProperty({ enum: ['manual'] }) origin!: 'manual';
  @ApiProperty({ format: 'uuid' }) settlement_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ example: '120.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ enum: LEDGER_ADJUSTMENT_STATUSES }) status!: string;
  @ApiProperty({ enum: REFUND_DESTINATIONS })
  destination_kind!: RefundDestination;
  @ApiProperty({ nullable: true, type: String }) destination_ref!:
    string | null;
  @ApiProperty({ nullable: true, type: String })
  custody_evidence_ref!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  requested_by!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  approved_by!: string | null;
  @ApiProperty() version!: number;
  @ApiProperty({
    description: 'Always false: a refund is never cash or provider settlement',
  })
  is_payment!: false;
}

export class FinanceLedgerRefundPageDto {
  @ApiProperty({ type: [FinanceLedgerRefundResponseDto] })
  data!: FinanceLedgerRefundResponseDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}
