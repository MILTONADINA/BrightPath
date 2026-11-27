import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';

export const SETTLEMENT_KINDS = ['cash', 'bank'] as const;
export type SettlementKind = (typeof SETTLEMENT_KINDS)[number];

/** Each kind owns its reference namespace (BP-BLUEPRINT-0258-R01-AC-001). */
export const SETTLEMENT_NAMESPACE: Readonly<Record<SettlementKind, string>> =
  Object.freeze({ cash: 'cash_receipt', bank: 'bank_reference' });

export const MONEY_STRING = /^(0|[1-9]\d{0,14})(\.\d{1,3})?$/;

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** POST /finance/settlements/manual (BP-FIN-MANUAL-SETTLEMENT-001). */
export class FinanceAdjustmentsRecordSettlementDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; one settlement per intent',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: SETTLEMENT_KINDS })
  @IsIn(SETTLEMENT_KINDS)
  kind!: SettlementKind;

  @ApiProperty({
    enum: Object.values(SETTLEMENT_NAMESPACE),
    description: 'Must equal the namespace owned by `kind`',
  })
  @IsIn(Object.values(SETTLEMENT_NAMESPACE))
  reference_namespace!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 64,
    description: 'Receipt number or bank reference',
  })
  @Transform(trim)
  @IsString()
  @Length(1, 64)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9\-/._]*$/)
  reference!: string;

  @ApiProperty({ format: 'uuid', description: 'Learner the settlement is for' })
  @IsUUID('4')
  student_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Payer (guardian) id related to the learner',
  })
  @IsUUID('4')
  payer_ref!: string;

  @ApiProperty({
    example: '2026-11-10',
    description: 'Date the money was captured',
  })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  captured_on!: string;

  @ApiProperty({ example: '1500.00', description: 'Exact decimal string' })
  @IsString()
  @Matches(MONEY_STRING)
  amount!: string;

  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 200,
    description: 'Opaque custody/evidence reference',
  })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  custody_evidence_ref!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Staff member holding custody of the money',
  })
  @IsUUID('4')
  custody_holder_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Obligation (invoice) proposed for allocation; allocation itself is a separate act',
  })
  @IsOptional()
  @IsUUID('4')
  proposed_obligation_id?: string;
}

export class FinanceAdjustmentsMoneyDto {
  @ApiProperty({ example: '1500.00' }) amount!: string;
  @ApiProperty({ example: '150000' }) amount_minor!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ example: 2 }) exponent!: number;
}

/** A manual settlement has no provider status field by construction. */
export class FinanceAdjustmentsSettlementResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: SETTLEMENT_KINDS }) kind!: string;
  @ApiProperty() reference_namespace!: string;
  @ApiProperty() reference!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) payer_ref!: string;
  @ApiProperty() captured_on!: string;
  @ApiProperty({ type: FinanceAdjustmentsMoneyDto })
  money!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  proposed_obligation_id!: string | null;
  @ApiProperty({
    description: 'Settled value not yet explicitly allocated',
    type: FinanceAdjustmentsMoneyDto,
  })
  unallocated!: FinanceAdjustmentsMoneyDto;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() replayed!: boolean;
  @ApiProperty() created_at!: string;
}
