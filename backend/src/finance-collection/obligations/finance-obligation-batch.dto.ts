import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
  LIST_CURSOR_SEQUENCE_DTO_PATTERN,
} from '../../common/bound-list-cursor.helper';

export const FINANCE_OBLIGATION_ITEM_OUTCOMES = [
  'pending',
  'issued',
  'refused',
] as const;
export type FinanceObligationItemOutcome =
  (typeof FINANCE_OBLIGATION_ITEM_OUTCOMES)[number];

export const FINANCE_OBLIGATION_REFUSAL_REASONS = [
  'missing_currency',
  'duplicate_payer_linkage',
  'no_payer_linkage',
  'stale_enrollment',
  'student_out_of_scope',
  'existing_obligation',
  'no_applicable_fee',
  'unrecorded_fee_replacement',
  'withdrawn_membership_old_row_enrolled',
] as const;
export type FinanceObligationRefusalReason =
  (typeof FINANCE_OBLIGATION_REFUSAL_REASONS)[number];

export const FINANCE_OBLIGATION_BATCH_STATUSES = [
  'running',
  'completed',
] as const;

/** Issue one obligation cohort from one published fee-policy version (FR-019). */
export class FinanceObligationBatchCreateDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a retry resumes the same frozen batch',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'A PUBLISHED fee-policy version; a draft can never issue',
  })
  @IsUUID()
  fee_policy_version_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description: 'Term of the version academic year; omit for year-wide',
  })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}

/** Continue an interrupted batch; issued and refused items are never redone. */
export class FinanceObligationBatchResumeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id of this resume',
  })
  @IsUUID()
  intent_id!: string;
}

export class FinanceObligationItemListQueryDto {
  @ApiPropertyOptional({
    enum: FINANCE_OBLIGATION_ITEM_OUTCOMES,
    description: '"pending" lists the unfinished items',
  })
  @IsOptional()
  @IsIn(FINANCE_OBLIGATION_ITEM_OUTCOMES)
  outcome?: FinanceObligationItemOutcome;

  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_SEQUENCE_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class FinanceObligationOutcomeCountsDto {
  @ApiProperty() pending!: number;
  @ApiProperty() issued!: number;
  @ApiProperty() refused!: number;
}

export class FinanceObligationBatchResponseDto {
  @ApiProperty() school_name!: string;
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) fee_policy_version_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  term_id!: string | null;
  @ApiProperty({ example: 'KES', nullable: true, type: String })
  currency!: string | null;
  @ApiProperty({ format: 'date' }) issue_date!: string;
  @ApiProperty({ format: 'date' }) due_date!: string;
  @ApiProperty() item_count!: number;
  @ApiProperty({ enum: FINANCE_OBLIGATION_BATCH_STATUSES }) status!: string;
  @ApiProperty({ type: FinanceObligationOutcomeCountsDto })
  counts!: FinanceObligationOutcomeCountsDto;
  @ApiProperty({
    description: 'Always false: issuing an obligation never settles it',
  })
  settled!: false;
}

export class FinanceObligationItemResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() sequence!: number;
  @ApiProperty({ format: 'uuid' }) item_intent_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ enum: FINANCE_OBLIGATION_ITEM_OUTCOMES })
  outcome!: FinanceObligationItemOutcome;
  @ApiProperty({
    enum: FINANCE_OBLIGATION_REFUSAL_REASONS,
    nullable: true,
    type: String,
  })
  refusal_reason!: FinanceObligationRefusalReason | null;
  @ApiProperty({
    type: [String],
    description:
      'Names of year-wide fees not billed here because this learner was already billed for them',
  })
  already_billed_lines!: string[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  invoice_id!: string | null;
  @ApiProperty({ example: '1500.00', nullable: true, type: String })
  amount!: string | null;
  @ApiProperty({ example: 'KES', nullable: true, type: String })
  currency!: string | null;
}

export class FinanceObligationItemPageDto {
  @ApiProperty({ type: [FinanceObligationItemResponseDto] })
  data!: FinanceObligationItemResponseDto[];
  @ApiProperty({
    nullable: true,
    type: String,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}
