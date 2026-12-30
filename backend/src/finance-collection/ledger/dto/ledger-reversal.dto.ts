import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../../finance-collection-intent.helper';

/** One explicit allocation to unwind as an appended fact. */
export class FinanceLedgerUnwindLineDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Obligation whose allocation is unwound',
  })
  @IsUUID()
  obligation_id!: string;

  @ApiProperty({ example: '500.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;
}

/**
 * Record one manual reversal as a new ledger transition against its source
 * settlement (FR-028, US-19.9). When the reversal exceeds the settlement's
 * unallocated value the actor names exactly which allocations unwind; no
 * implicit order is ever applied. Provider reversals are recorded only from
 * authenticated evidence through the provider seam, never through this DTO.
 */
export class FinanceLedgerReversalRequestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Source settlement id' })
  @IsUUID()
  settlement_id!: string;

  @ApiProperty({ example: '500.00', pattern: '^\\d+\\.\\d{2}$' })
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
