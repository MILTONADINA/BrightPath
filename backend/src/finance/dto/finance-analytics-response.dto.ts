import { ApiProperty } from '@nestjs/swagger';

const MONEY = {
  type: String,
  pattern: '^-?\\d+\\.\\d{2}$',
  example: '1250.00',
  description: 'Exact fixed-decimal money string; never a JSON number',
} as const;

class CurrencyResponseDto {
  @ApiProperty({ type: String, nullable: true, example: 'KES' })
  currency!: string | null;
}

export class MonthlyRevenueResponseDto extends CurrencyResponseDto {
  @ApiProperty({ example: '2026-08' }) month!: string;
  @ApiProperty(MONEY) revenue!: string;
  @ApiProperty({ type: Number, example: 12 }) invoice_count!: number;
  @ApiProperty({ type: Number, example: 14 }) paid_count!: number;
}

export class MrrAnalyticsResponseDto extends CurrencyResponseDto {
  @ApiProperty(MONEY) current_mrr!: string;
  @ApiProperty(MONEY) previous_mrr!: string;
  @ApiProperty({ type: Number, example: 4.25 }) growth_percentage!: number;
}

export class AverageInvoiceAnalyticsResponseDto extends CurrencyResponseDto {
  @ApiProperty(MONEY) average_amount!: string;
  @ApiProperty(MONEY) median_amount!: string;
  @ApiProperty({ type: Number, example: 35 }) total_invoices!: number;
}

export class CollectionRateAnalyticsResponseDto extends CurrencyResponseDto {
  @ApiProperty({ type: Number, example: 82.5 }) collection_rate!: number;
  @ApiProperty(MONEY) total_invoiced!: string;
  @ApiProperty(MONEY) total_collected!: string;
}

export class PaymentMethodAnalyticsResponseDto extends CurrencyResponseDto {
  @ApiProperty({ type: String, nullable: true, example: 'stripe' })
  method!: string | null;
  @ApiProperty({ type: Number, example: 7 }) count!: number;
  @ApiProperty(MONEY) total_amount!: string;
  @ApiProperty({ type: Number, example: 25.5 }) percentage!: number;
}

export class PaymentMethodBreakdownResponseDto {
  @ApiProperty({ example: 'cash' }) method!: string;
  @ApiProperty(MONEY) amount!: string;
  @ApiProperty({ type: Number, example: 4 }) count!: number;
}

export class PaymentAnalyticsResponseDto extends CurrencyResponseDto {
  @ApiProperty(MONEY) total_collected!: string;
  @ApiProperty(MONEY) total_pending!: string;
  @ApiProperty(MONEY) total_overdue!: string;
  @ApiProperty({ type: Number, example: 77.25 }) collection_rate!: number;
  @ApiProperty({ type: Number, example: 3.5 }) avg_payment_time_days!: number;
  @ApiProperty({ type: [PaymentMethodBreakdownResponseDto] })
  payment_method_breakdown!: PaymentMethodBreakdownResponseDto[];
}
