import { ApiProperty } from '@nestjs/swagger';

export const PLATFORM_EXACT_MONEY = {
  type: String,
  pattern: '^-?\\d+\\.\\d{2}$',
  example: '1250.00',
  description: 'Exact fixed-decimal money string; never a JSON number',
} as const;

export class PlatformCurrencyBucketResponseDto {
  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;
}

export class PlatformConvertedRevenueResponseDto {
  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  byCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty({
    description: 'Whether more than one native currency contributed',
  })
  mixedCurrency!: boolean;

  @ApiProperty({ type: [String] })
  unconvertedCurrencies!: string[];
}

export class PlatformStatsResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  totalTenants!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  activeTenants!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  totalUsers!: number;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  monthlyRevenue!: string;
}

export class PlatformMetricsResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  total_tenants!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  active_tenants!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  total_students!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  total_staff!: number;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  total_revenue!: string;

  @ApiProperty({ example: 'KES' })
  total_revenue_currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  total_revenue_by_currency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty({ type: [String] })
  total_revenue_unconverted_currencies!: string[];

  @ApiProperty(PLATFORM_EXACT_MONEY)
  mrr!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  arr!: string;

  @ApiProperty({ type: Number, nullable: true, example: null })
  churn_rate!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: null })
  growth_rate!: number | null;
}

export class PlatformFailedPaymentResponseDto {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty({ example: 'failed' })
  issue_type!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  amount!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  due_date!: string;
}

export class PlatformDashboardMetricsResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  totalTenants!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  activeSubscriptions!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  totalActiveUsers!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  totalStudentsManaged!: number;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenueThisMonth!: string;

  @ApiProperty({ example: 'KES' })
  revenueCurrency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  revenueByCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty()
  revenueMixedCurrency!: boolean;

  @ApiProperty({ type: [String] })
  revenueUnconvertedCurrencies!: string[];
}

export class PlatformMrrResponseDto {
  @ApiProperty(PLATFORM_EXACT_MONEY)
  current_mrr!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  previous_mrr!: string;

  @ApiProperty({ example: 'USD' })
  previous_mrr_currency!: string;

  @ApiProperty({ type: [String] })
  previous_mrr_unconverted_currencies!: string[];

  @ApiProperty({ type: Number, example: 4.25 })
  growth_rate!: number;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  projected_arr!: string;
}
