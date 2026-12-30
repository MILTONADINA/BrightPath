import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../finance-collection-intent.helper';

export const FINANCE_DISPUTE_STATUSES = [
  'open',
  'upheld',
  'rejected',
  'withdrawn',
] as const;
export type FinanceDisputeStatus = (typeof FINANCE_DISPUTE_STATUSES)[number];
export const FINANCE_DISPUTE_OUTCOMES = [
  'upheld',
  'rejected',
  'withdrawn',
] as const;
export type FinanceDisputeOutcome = (typeof FINANCE_DISPUTE_OUTCOMES)[number];

/** Open one dispute against one settled payment (FR-024, US-19.9). */
export class FinanceDisputeOpenDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Disputed settlement (payment) id',
  })
  @IsUUID()
  payment_id!: string;

  @ApiProperty({ example: '500.00', pattern: '^\\d+\\.\\d{2}$' })
  @IsString()
  @Matches(FINANCE_EXACT_MONEY_PATTERN)
  amount!: string;

  @ApiProperty({ example: 'KES', pattern: '^[A-Z]{3}$' })
  @IsString()
  @Matches(FINANCE_CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'Response deadline as recorded from the dispute notice',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  response_deadline?: string;
}

/** Resolve one open dispute; the resolver is never the opener. */
export class FinanceDisputeResolveDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: FINANCE_DISPUTE_OUTCOMES })
  @IsIn(FINANCE_DISPUTE_OUTCOMES)
  outcome!: FinanceDisputeOutcome;

  @ApiProperty({ minLength: 3, maxLength: 1000 })
  @IsString()
  @Length(3, 1000)
  reason!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version the resolver saw (compare-and-set)',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class FinanceDisputeListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  payment_id?: string;

  @ApiPropertyOptional({ enum: FINANCE_DISPUTE_STATUSES })
  @IsOptional()
  @IsIn(FINANCE_DISPUTE_STATUSES)
  status?: FinanceDisputeStatus;

  @ApiPropertyOptional({ format: 'uuid' })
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

export class FinanceDisputeResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ example: '500.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ enum: FINANCE_DISPUTE_STATUSES })
  status!: FinanceDisputeStatus;
  @ApiProperty() version!: number;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  response_deadline!: string | null;
  @ApiProperty({
    description: 'Settlement truth is never edited by a dispute transition',
  })
  settlement_unchanged!: true;
}
