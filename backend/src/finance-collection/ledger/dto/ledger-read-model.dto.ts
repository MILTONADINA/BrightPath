import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { FINANCE_CURRENCY_PATTERN } from '../../finance-collection-intent.helper';
import { FinanceLedgerSettlementSummaryDto } from './ledger-allocation.dto';

export const LEDGER_OBLIGATION_SETTLEMENT_STATES = [
  'unsettled',
  'partially_settled',
  'settled',
  'discharged_without_payment',
] as const;

/**
 * Obligation balance derived only from ledger facts (FR-010). Settlement is
 * shown only from allocations of captured or manual settlement; credits and
 * waivers are listed separately and are never payment.
 */
export class FinanceLedgerObligationBalanceDto {
  @ApiProperty({ format: 'uuid' }) obligation_id!: string;
  @ApiProperty({ example: 'KES', nullable: true, type: String })
  currency!: string | null;
  @ApiProperty({ example: '10000.00' }) total!: string;
  @ApiProperty({
    example: '0.00',
    description:
      'Pre-ledger invoices.amount_paid; counted against headroom but never shown as settlement',
  })
  legacy_recorded_paid!: string;
  @ApiProperty({ example: '4000.00' }) settled_allocated!: string;
  @ApiProperty({ example: '500.00' }) credited!: string;
  @ApiProperty({ example: '0.00' }) waived!: string;
  @ApiProperty({ example: '5500.00' }) outstanding!: string;
  @ApiProperty({ enum: LEDGER_OBLIGATION_SETTLEMENT_STATES })
  settlement_state!: (typeof LEDGER_OBLIGATION_SETTLEMENT_STATES)[number];
}

/** Receipt projection of one settlement; never "settled" before the fact. */
export class FinanceLedgerReceiptDto extends FinanceLedgerSettlementSummaryDto {
  @ApiProperty({ enum: ['manual', 'provider'] }) origin!: string;
  @ApiProperty({
    enum: ['settled', 'not_settled'],
    description: 'not_settled for accepted, indeterminate or failed funds',
  })
  label!: 'settled' | 'not_settled';
}

export class FinanceLedgerReconciliationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'One school in scope' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsOptional()
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency?: string;
}

/** One currency's totals; currencies are never summed together. */
export class FinanceLedgerCurrencyTotalsDto {
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ example: '9000.00', description: 'Captured + manual' })
  settled!: string;
  @ApiProperty({ example: '1000.00', description: 'Accepted + indeterminate' })
  not_settled!: string;
  @ApiProperty({ example: '6000.00' }) allocated!: string;
  @ApiProperty({
    example: '500.00',
    description: 'Applied refunds and reversals',
  })
  returned!: string;
  @ApiProperty({
    example: '0.00',
    description: 'Pending refunds and reversals',
  })
  returns_pending!: string;
  @ApiProperty({
    example: '250.00',
    description: 'Applied credits (not payment)',
  })
  credited!: string;
  @ApiProperty({
    example: '2500.00',
    description: 'settled − allocated − returned − pending returns (floor)',
  })
  unallocated!: string;
  @ApiProperty({ description: 'allocated + applied returns <= settled' })
  conserved!: boolean;
}

export class FinanceLedgerReconciliationDto {
  @ApiProperty({ type: [FinanceLedgerCurrencyTotalsDto] })
  currencies!: FinanceLedgerCurrencyTotalsDto[];
  @ApiProperty({ description: 'True when every group in scope was read' })
  complete!: boolean;
}
