import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const EXACT_MONEY_PATTERN = '^\\d+\\.\\d{2}$';

export class PlatformInvoiceCurrencyTotalResponseDto {
  @ApiProperty({
    type: String,
    example: 'USD',
    pattern: '^[A-Z]{3}$',
    nullable: true,
  })
  currency!: string | null;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact currency-bucket total; never a JSON number',
  })
  amount!: string;
}

export class PlatformSubscriptionInvoiceRowResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  tenant_name!: string;

  @ApiProperty()
  invoice_number!: string;

  @ApiProperty({
    type: String,
    pattern: EXACT_MONEY_PATTERN,
    description: 'Exact invoice total; never a JSON number',
  })
  amount!: string;

  @ApiProperty({
    type: String,
    example: 'USD',
    pattern: '^[A-Z]{3}$',
    nullable: true,
  })
  currency!: string | null;

  @ApiProperty({ enum: ['paid', 'cancelled', 'overdue', 'pending'] })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  due_date!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  paid_date?: string;
}

export class PlatformSubscriptionInvoicePageMetaResponseDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class PlatformSubscriptionInvoiceTotalsResponseDto {
  @ApiProperty({ type: [PlatformInvoiceCurrencyTotalResponseDto] })
  paid!: PlatformInvoiceCurrencyTotalResponseDto[];

  @ApiProperty({ type: [PlatformInvoiceCurrencyTotalResponseDto] })
  pending!: PlatformInvoiceCurrencyTotalResponseDto[];

  @ApiProperty({ type: [PlatformInvoiceCurrencyTotalResponseDto] })
  overdue!: PlatformInvoiceCurrencyTotalResponseDto[];
}

export class PlatformSubscriptionInvoicesPageResponseDto {
  @ApiProperty({ type: [PlatformSubscriptionInvoiceRowResponseDto] })
  data!: PlatformSubscriptionInvoiceRowResponseDto[];

  @ApiProperty({ type: PlatformSubscriptionInvoicePageMetaResponseDto })
  meta!: PlatformSubscriptionInvoicePageMetaResponseDto;

  @ApiProperty({ type: PlatformSubscriptionInvoiceTotalsResponseDto })
  totals!: PlatformSubscriptionInvoiceTotalsResponseDto;
}
