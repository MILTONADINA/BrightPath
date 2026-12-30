import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';
import { MONEY_STRING } from './finance-adjustments-settlement.dto';

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** POST /finance/approval-policies (preparer step, FR-024). */
export class FinanceAdjustmentsPrepareApprovalPolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;

  @ApiProperty({
    example: '5000.00',
    description: 'Aggregate per payer and window one approver may approve',
  })
  @IsString()
  @Matches(MONEY_STRING)
  single_approver_limit!: string;

  @ApiProperty({ minimum: 1, maximum: 366 })
  @IsInt()
  @Min(1)
  @Max(366)
  aggregation_window_days!: number;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description: 'Reviewed policy source reference',
  })
  @IsString()
  @Length(3, 500)
  policy_source_ref!: string;
}

/** Body shared by approve/accept style acts that carry only an intent. */
export class FinanceAdjustmentsIntentOnlyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;
}

export class FinanceAdjustmentsApprovalPolicyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() version!: number;
  @ApiProperty() single_approver_limit_minor!: string;
  @ApiProperty() aggregation_window_days!: number;
  @ApiProperty() effective_from!: string;
  @ApiProperty({ enum: ['pending_approval', 'approved'] }) state!: string;
  @ApiProperty() replayed!: boolean;
}

export const COLLECTION_ACTION_KINDS = [
  'reminder',
  'penalty',
  'collection',
  'write_off',
  'automatic_allocation',
] as const;

/** POST /finance/collection-policies (draft only, FR-013, FR-025). */
export class FinanceAdjustmentsPrepareCollectionPolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: COLLECTION_ACTION_KINDS })
  @IsIn(COLLECTION_ACTION_KINDS)
  action_kind!: (typeof COLLECTION_ACTION_KINDS)[number];

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  basis_ref!: string;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  notice_ref!: string;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  hardship_ref!: string;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  dispute_ref!: string;
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  cost_ref!: string;
}

export class FinanceAdjustmentsCollectionPolicyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() action_kind!: string;
  @ApiProperty() version!: number;
  @ApiProperty({
    enum: ['draft'],
    description: 'No activation operation exists; drafts never act',
  })
  state!: string;
  @ApiProperty() replayed!: boolean;
}
