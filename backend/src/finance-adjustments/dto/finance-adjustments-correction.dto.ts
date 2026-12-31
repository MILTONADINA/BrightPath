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
import { Transform, Type } from 'class-transformer';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';
import {
  FinanceAdjustmentsMoneyDto,
  MONEY_STRING,
} from './finance-adjustments-settlement.dto';
import {
  PayerText,
  PAYER_TEXT_MAX_LENGTH,
} from './finance-adjustments-payer.decorator';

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

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Correction this one supersedes',
  })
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

  @ApiProperty({
    minimum: 0,
    description: 'Source version the preparer saw (stale-base guard)',
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  base_version!: number;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 200,
    description: 'Opaque evidence reference',
  })
  @IsString()
  @Length(1, 200)
  evidence_ref!: string;

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: 200,
    description: 'Required for refunds: verified destination reference',
  })
  @ValidateIf(
    (o: FinanceAdjustmentsPrepareCorrectionDto) =>
      o.kind === 'refund' || o.destination_ref !== undefined,
  )
  @IsString()
  @Length(1, 200)
  destination_ref?: string;

  @ApiPropertyOptional({
    maxLength: PAYER_TEXT_MAX_LENGTH,
    description: "Payer as written; omitted, the source settlement's payer",
  })
  @ValidateIf(
    (o: FinanceAdjustmentsPrepareCorrectionDto) => o.payer_text !== undefined,
  )
  @PayerText()
  payer_text?: string;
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
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  prior_correction_id!: string | null;
  @ApiProperty({ enum: CORRECTION_KINDS }) kind!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  money!: FinanceAdjustmentsMoneyDto;
  @ApiProperty() base_version!: number;
  @ApiProperty({ enum: ['pending_approval', 'approved', 'refused'] })
  state!: string;
  @ApiProperty({ type: [FinanceAdjustmentsLedgerEntryDto] })
  entries!: FinanceAdjustmentsLedgerEntryDto[];
  @ApiProperty({ format: 'uuid' }) prepared_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) decided_by!:
    string | null;
  @ApiProperty() replayed!: boolean;
}

/** Correction states as the server derives them (no stored status column). */
export const CORRECTION_STATES = [
  'pending_approval',
  'approved',
  'refused',
] as const;
export type CorrectionState = (typeof CORRECTION_STATES)[number];

/** GET /finance/corrections (keyset list, BP-FIN-CORRECTION-001). */
export class FinanceAdjustmentsCorrectionListQueryDto {
  @ApiPropertyOptional({
    enum: CORRECTION_STATES,
    description: 'Only corrections in this state; omitted means every state',
  })
  @IsOptional()
  @IsIn(CORRECTION_STATES)
  status?: CorrectionState;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: last correction id of the previous page',
  })
  @IsOptional()
  @IsUUID('4')
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** One row of the correction list: no payer, learner, reason or evidence. */
export class FinanceAdjustmentsCorrectionSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) source_id!: string;
  @ApiProperty({ enum: CORRECTION_KINDS }) kind!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  money!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ enum: CORRECTION_STATES }) state!: string;
  @ApiProperty({ format: 'uuid' }) prepared_by!: string;
  @ApiProperty({
    description: 'True when the caller prepared it (and so cannot decide it)',
  })
  caller_is_preparer!: boolean;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class FinanceAdjustmentsCorrectionListResponseDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [FinanceAdjustmentsCorrectionSummaryDto] })
  items!: FinanceAdjustmentsCorrectionSummaryDto[];

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Pass as `after` for the next page; null on the last page',
  })
  next_cursor!: string | null;

  @ApiProperty({
    enum: ['COMPLETE', 'INCOMPLETE'],
    description:
      'COMPLETE only when next_cursor is null; INCOMPLETE means more matching corrections remain in the caller school',
  })
  completeness!: 'COMPLETE' | 'INCOMPLETE';
}

/**
 * GET /finance/corrections/:id. What an approver needs to decide: the
 * correction, its reason and evidence, and the source's current remaining
 * value and version (so a stale base or headroom refusal is visible before
 * deciding). Payer and learner identifiers are not exposed.
 */
export class FinanceAdjustmentsCorrectionDetailDto extends FinanceAdjustmentsCorrectionResponseDto {
  @ApiProperty() reason!: string;
  @ApiProperty({ description: 'Opaque evidence reference' })
  evidence_ref!: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Refund destination reference',
  })
  destination_ref!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  decided_at!: string | null;
  @ApiProperty({ nullable: true, type: String }) decision_note!: string | null;
  @ApiProperty({
    type: FinanceAdjustmentsMoneyDto,
    description: 'Source value still correctable now',
  })
  source_remaining!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({
    description:
      'Source version now; differs from base_version when the base is stale',
  })
  source_version!: number;
  @ApiProperty({
    description: 'True when the caller prepared it (and so cannot decide it)',
  })
  caller_is_preparer!: boolean;
}
