import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FINANCE_CURRENCY_PATTERN,
  FINANCE_EXACT_MONEY_PATTERN,
} from '../finance-collection-intent.helper';

export const FINANCE_WAIVER_STATUSES = [
  'requested',
  'applied',
  'rejected',
] as const;
export type FinanceWaiverStatus = (typeof FINANCE_WAIVER_STATUSES)[number];

/** Request one exact waiver against one obligation (FR-020, US-19.5). */
export class FinanceWaiverRequestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Obligation (invoice) id' })
  @IsUUID()
  invoice_id!: string;

  @ApiProperty({ example: '1500.00', pattern: '^\\d+\\.\\d{2}$' })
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

  @ApiProperty({
    minLength: 1,
    maxLength: 120,
    description: 'Reference of the approved school waiver policy relied on',
  })
  @IsString()
  @Length(1, 120)
  policy_reference!: string;
}

/** Approve or reject a requested waiver; the decider is never the requester. */
export class FinanceWaiverDecisionDto {
  @ApiProperty({ format: 'uuid', description: 'Decision intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['apply', 'reject'] })
  @IsIn(['apply', 'reject'])
  decision!: 'apply' | 'reject';

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class FinanceWaiverListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  invoice_id?: string;

  @ApiPropertyOptional({ enum: FINANCE_WAIVER_STATUSES })
  @IsOptional()
  @IsIn(FINANCE_WAIVER_STATUSES)
  status?: FinanceWaiverStatus;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Opaque cursor (last id)',
  })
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

export class FinanceWaiverResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty({ example: '1500.00' }) amount!: string;
  @ApiProperty({ example: 'KES' }) currency!: string;
  @ApiProperty({ enum: FINANCE_WAIVER_STATUSES }) status!: FinanceWaiverStatus;
  @ApiProperty() version!: number;
  @ApiProperty({
    description:
      'Always "waiver": a waiver is never cash or provider settlement',
  })
  kind!: 'waiver';
}
