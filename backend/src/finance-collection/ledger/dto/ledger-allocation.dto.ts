import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LiveKeysetModeDto } from '../../../common/dto/keyset-list-mode.dto';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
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
import { LEDGER_SETTLEMENT_STATES } from '../ledger.constants';

/** One explicit allocation line: an exact amount to one obligation. */
export class FinanceLedgerAllocationLineDto {
  @ApiProperty({ format: 'uuid', description: 'Obligation (invoice) id' })
  @IsUUID()
  obligation_id!: string;

  @ApiProperty({ example: '1500.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;
}

/**
 * Allocate one conclusively captured or manual settlement across explicitly
 * named obligations (FR-022, US-19.4). There is no automatic or oldest-first
 * rule: every line is the actor's explicit decision.
 */
export class FinanceLedgerAllocateDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id (ZERO_OR_ONE); a replay returns the prior allocation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({
    type: [FinanceLedgerAllocationLineDto],
    minItems: 1,
    maxItems: 20,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FinanceLedgerAllocationLineDto)
  lines!: FinanceLedgerAllocationLineDto[];
}

export class FinanceLedgerAllocationListQueryDto {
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

export class FinanceLedgerAllocationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) settlement_id!: string;
  @ApiProperty({ format: 'uuid' }) obligation_id!: string;
  @ApiProperty({ enum: ['allocate', 'unwind'] }) kind!: 'allocate' | 'unwind';
  @ApiProperty({ example: '1500.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Reversal that caused an unwind; null for an allocation',
  })
  cause_adjustment_id!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** Settlement remaining value, always visible (BP-BLUEPRINT-0268-R01-AC-001). */
export class FinanceLedgerSettlementSummaryDto {
  @ApiProperty({ format: 'uuid' }) settlement_id!: string;
  @ApiProperty({ enum: LEDGER_SETTLEMENT_STATES }) state!: string;
  @ApiProperty({ description: 'True only for captured or manual settlement' })
  is_settled!: boolean;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ example: '5000.00' }) amount!: string;
  @ApiProperty({ example: '1500.00' }) allocated!: string;
  @ApiProperty({
    example: '0.00',
    description: 'Applied refunds and reversals',
  })
  returned!: string;
  @ApiProperty({
    example: '0.00',
    description: 'Pending refunds and reversals',
  })
  reserved!: string;
  @ApiProperty({ example: '3500.00' }) unallocated!: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Approved allocation policy; always null (none approved)',
  })
  allocation_policy!: null;
}

export class FinanceLedgerAllocateResponseDto {
  @ApiProperty({ type: [FinanceLedgerAllocationResponseDto] })
  allocations!: FinanceLedgerAllocationResponseDto[];
  @ApiProperty({ type: FinanceLedgerSettlementSummaryDto })
  settlement!: FinanceLedgerSettlementSummaryDto;
  @ApiProperty({
    description: 'True when this response replays a prior intent',
  })
  replayed!: boolean;
}

export class FinanceLedgerAllocationPageDto extends LiveKeysetModeDto {
  @ApiProperty({ type: [FinanceLedgerAllocationResponseDto] })
  data!: FinanceLedgerAllocationResponseDto[];
  @ApiProperty({
    nullable: true,
    type: String,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
  @ApiProperty({ type: FinanceLedgerSettlementSummaryDto })
  settlement!: FinanceLedgerSettlementSummaryDto;
}
