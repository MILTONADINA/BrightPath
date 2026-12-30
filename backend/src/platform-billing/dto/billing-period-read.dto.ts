import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator';

export class PlatformBillingPeriodsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'next_after of the previous page',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  after?: string;
}

export class PlatformBillingProrationDto {
  @ApiProperty({ format: 'date-time' })
  term_starts_at!: string;

  @ApiProperty()
  billed_days!: number;

  @ApiProperty()
  term_days!: number;

  @ApiProperty({ description: 'Whole-term amount in minor units' })
  term_amount_minor!: string;
}

export class PlatformBillingPeriodDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  invoice_number!: string;

  @ApiProperty()
  practice_only!: boolean;

  @ApiProperty()
  term_no!: number;

  @ApiProperty({ format: 'date-time' })
  starts_at!: string;

  @ApiProperty({ format: 'date-time' })
  ends_at!: string;

  @ApiProperty({ enum: ['term', 'month'] })
  cadence!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ description: 'Integer minor units as a decimal string' })
  amount_minor!: string;

  @ApiProperty({ description: 'Per learner, integer minor units' })
  rate_minor!: string;

  @ApiProperty({ description: 'Integer minor units' })
  minimum_minor!: string;

  @ApiProperty()
  price_version!: string;

  @ApiProperty()
  region!: string;

  @ApiProperty()
  learner_count!: number;

  @ApiProperty({ format: 'date-time' })
  learner_cutoff!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  learner_counted_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  calendar_version!: string | null;

  @ApiProperty({ type: PlatformBillingProrationDto, nullable: true })
  proration!: PlatformBillingProrationDto | null;

  @ApiProperty({ enum: ['undetermined'] })
  tax_status!: string;

  @ApiProperty()
  paid!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paid_recorded_at!: string | null;
}

export class PlatformBillingPeriodPageDto {
  @ApiProperty({ type: [PlatformBillingPeriodDto] })
  items!: PlatformBillingPeriodDto[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  next_after!: string | null;

  @ApiProperty({ type: String, enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
