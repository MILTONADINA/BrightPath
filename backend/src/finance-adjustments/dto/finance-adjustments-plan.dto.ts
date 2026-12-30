import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';
import { MONEY_STRING } from './finance-adjustments-settlement.dto';

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class FinanceAdjustmentsPlanInstallmentDto {
  @ApiProperty({ example: '2026-12-01' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due_on!: string;

  @ApiProperty({ example: '250.00' })
  @IsString()
  @Matches(MONEY_STRING)
  amount!: string;
}

/** POST /finance/plan-agreements (proposal only; silence never accepts). */
export class FinanceAdjustmentsProposePlanDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') student_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Guardian who must accept' })
  @IsUUID('4')
  payer_ref!: string;

  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;

  @ApiProperty({
    type: [FinanceAdjustmentsPlanInstallmentDto],
    minItems: 1,
    maxItems: 24,
  })
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => FinanceAdjustmentsPlanInstallmentDto)
  installments!: FinanceAdjustmentsPlanInstallmentDto[];
}

/** POST /finance/plan-agreements/:id/renegotiate: new terms supersede, old kept. */
export class FinanceAdjustmentsRenegotiatePlanDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;

  @ApiProperty({
    type: [FinanceAdjustmentsPlanInstallmentDto],
    minItems: 1,
    maxItems: 24,
  })
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => FinanceAdjustmentsPlanInstallmentDto)
  installments!: FinanceAdjustmentsPlanInstallmentDto[];
}

/** POST /finance/plan-agreements/:id/missed-installment: opens review. */
export class FinanceAdjustmentsMissedInstallmentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due_on!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;
}

export const PLAN_STATES = [
  'proposed',
  'agreed',
  'review',
  'superseded',
] as const;

export class FinanceAdjustmentsPlanResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: PLAN_STATES }) state!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty() currency!: string;
  @ApiProperty() total_minor!: string;
  @ApiProperty({ type: [FinanceAdjustmentsPlanInstallmentDto] })
  installments!: FinanceAdjustmentsPlanInstallmentDto[];
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Agreement that superseded this one',
  })
  successor_id!: string | null;
  @ApiProperty() replayed!: boolean;
}
