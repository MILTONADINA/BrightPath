import { ApiProperty } from '@nestjs/swagger';
import {
  PLATFORM_EXACT_MONEY,
  PlatformCurrencyBucketResponseDto,
} from './platform-metrics-response.dto';

export class PlatformPaymentIssueTenantResponseDto {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ description: 'ISO date-time, or an empty string when absent' })
  current_period_end!: string;

  @ApiProperty({
    type: () => PlatformPaymentIssueTenantNameResponseDto,
    nullable: true,
  })
  tenants!: PlatformPaymentIssueTenantNameResponseDto | null;
}

export class PlatformPaymentIssueTenantNameResponseDto {
  @ApiProperty()
  name!: string;
}

export class PlatformDashboardPaymentIssuesResponseDto {
  @ApiProperty({ type: Number, minimum: 0 })
  count!: number;

  @ApiProperty({ type: [PlatformPaymentIssueTenantResponseDto] })
  tenants!: PlatformPaymentIssueTenantResponseDto[];
}

export class PlatformMonthlyRevenueResponseDto {
  @ApiProperty({ pattern: '^\\d{4}-\\d{2}$', example: '2026-08' })
  month!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  new_revenue!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  churned_revenue!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  byCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty()
  mixedCurrency!: boolean;

  @ApiProperty({ type: [String] })
  unconvertedCurrencies!: string[];
}

export class PlatformRevenueByPlanResponseDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  tier!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  count!: number;

  @ApiProperty()
  plan_name!: string;

  @ApiProperty()
  plan_id!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  subscriber_count!: number;

  @ApiProperty({ type: Number, minimum: 0, maximum: 100 })
  percentage!: number;
}

export class PlatformRevenueByCountryResponseDto {
  @ApiProperty()
  country!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  count!: number;

  @ApiProperty()
  country_code!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  tenant_count!: number;

  @ApiProperty({ type: Number, minimum: 0, maximum: 100 })
  percentage!: number;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  byCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty({ type: [String] })
  unconvertedCurrencies!: string[];
}

export class PlatformTopTenantResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  country!: string;

  @ApiProperty()
  level!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  monthlyRevenue!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  revenue!: string;

  @ApiProperty()
  plan!: string;

  @ApiProperty({ description: 'ISO date-time, or an empty string when absent' })
  joined_date!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  byCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty({ type: [String] })
  unconvertedCurrencies!: string[];
}

export class PlatformOutstandingResponseDto {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty(PLATFORM_EXACT_MONEY)
  amount!: string;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ type: [PlatformCurrencyBucketResponseDto] })
  byCurrency!: PlatformCurrencyBucketResponseDto[];

  @ApiProperty()
  mixedCurrency!: boolean;

  @ApiProperty({ type: [String] })
  unconvertedCurrencies!: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  due_date!: string;

  @ApiProperty({ type: Number, minimum: 0 })
  days_overdue!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  invoice_count!: number;
}
