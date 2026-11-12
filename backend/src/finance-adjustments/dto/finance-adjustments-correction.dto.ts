import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
} from 'class-validator';
import { Transform } from 'class-transformer';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';
import { FinanceAdjustmentsMoneyDto, MONEY_STRING } from './finance-adjustments-settlement.dto';

/** Distinct transitions under BP-FIN-ADJUSTMENT-001 (FR-011). */
export const CORRECTION_KINDS = [
  'reversal',
  'refund',
  'credit',
  'waiver',
  'write_off',
] as const;
export type CorrectionKind = (typeof CORRECTION_KINDS)[number];

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** POST /finance/corrections (BP-FIN-CORRECTION-001, preparer step). */
export class FinanceAdjustmentsPrepareCorrectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Source settlement fact' })
  @IsUUID('4')
  source_id!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Correction this one supersedes' })
  @IsOptional()
  @IsUUID('4')
  prior_correction_id?: string;

  @ApiProperty({ enum: CORRECTION_KINDS })
  @IsIn(CORRECTION_KINDS)
  kind!: CorrectionKind;

  @ApiProperty({ example: '100.00' })
  @IsString()
  @Matches(MONEY_STRING)
  amount!: string;

  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;

  @ApiProperty({ minimum: 0, description: 'Source version the preparer saw (stale-base guard)' })
  @IsInt()
  @Min(0)
  @Max(100000)
  base_version!: number;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ minLength: 1, maxLength: 200, description: 'Opaque evidence reference' })
  @IsString()
  @Length(1, 200)
  evidence_ref!: string;

  @ApiPropertyOptional({ minLength: 1, maxLength: 200, description: 'Required for refunds: verified destination reference' })
  @ValidateIf((o: FinanceAdjustmentsPrepareCorrectionDto) => o.kind === 'refund' || o.destination_ref !== undefined)
  @IsString()
  @Length(1, 200)
  destination_ref?: string;
}

export const CORRECTION_DECISIONS = ['approved', 'refused'] as const;

/** POST /finance/corrections/:id/approve (approver step). */
export class FinanceAdjustmentsDecideCorrectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: CORRECTION_DECISIONS })
  @IsIn(CORRECTION_DECISIONS)
  decision!: (typeof CORRECTION_DECISIONS)[number];

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;
}

export class FinanceAdjustmentsLedgerEntryDto {
  @ApiProperty() account!: string;
  @ApiProperty({ example: '-10000' }) amount_minor!: string;
}

export class FinanceAdjustmentsCorrectionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) source_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true }) prior_correction_id!: string | null;
  @ApiProperty({ enum: CORRECTION_KINDS }) kind!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto }) money!: FinanceAdjustmentsMoneyDto;
  @ApiProperty() base_version!: number;
  @ApiProperty({ enum: ['pending_approval', 'approved', 'refused'] }) state!: string;
  @ApiProperty({ type: [FinanceAdjustmentsLedgerEntryDto] }) entries!: FinanceAdjustmentsLedgerEntryDto[];
  @ApiProperty({ format: 'uuid' }) prepared_by!: string;
  @ApiProperty({ format: 'uuid', nullable: true }) decided_by!: string | null;
  @ApiProperty() replayed!: boolean;
}
