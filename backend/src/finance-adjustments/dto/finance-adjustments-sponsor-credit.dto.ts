import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** GET /aid/sponsor-credits: keyset page of the credits a sponsor funds. */
export class FinanceAdjustmentsSponsorCreditQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Only the credits of this award. An award the caller may not read answers like an unknown one',
  })
  @IsOptional()
  @IsUUID('4')
  award_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: last credit id of the previous page',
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

/**
 * The minimum disclosure of one funded credit (FR-016): the award it funds,
 * the exact amount and currency, its status and its dates. There is no
 * learner, payer, obligation, family or academic field.
 */
export class FinanceAdjustmentsSponsorCreditDto {
  @ApiProperty({ format: 'uuid' }) credit_id!: string;
  @ApiProperty({ format: 'uuid', description: 'The award this credit funds' })
  award_id!: string;
  @ApiProperty({ example: '250.00', description: 'Exact decimal string' })
  amount!: string;
  @ApiProperty({ example: 'USD' }) currency!: string;
  @ApiProperty({ enum: ['applied'] }) status!: 'applied';
  @ApiProperty({ format: 'date-time' }) awarded_at!: string;
  @ApiProperty({ format: 'date-time' }) applied_at!: string;
}

export class FinanceAdjustmentsSponsorCreditPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [FinanceAdjustmentsSponsorCreditDto] })
  items!: FinanceAdjustmentsSponsorCreditDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;

  @ApiProperty({
    enum: ['COMPLETE'],
    description:
      'COMPLETE: every credit the caller may read is reachable through next_cursor. No total is given, so a count never reveals a learner the caller may not see',
  })
  completeness!: 'COMPLETE';
}
