import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty } from '@nestjs/swagger';

/** Envelope metadata for the cursor-paged growing finance lists (INV-TRUTH-022). */
export class FinanceCursorPageMetaDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class SubscriptionInvoiceCursorItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ type: String, pattern: '^-?\\d+\\.\\d{2}$' }) amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  due_date!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    required: false,
  })
  paid_date?: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    required: false,
  })
  created_at?: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  billing_period_start!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  billing_period_end!: string | null;
}

export class SubscriptionPaymentCursorItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  invoice_id!: string | null;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, pattern: '^-?\\d+\\.\\d{2}$' }) amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty({ type: String, nullable: true }) method!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, required: false }) transaction_id?: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  processed_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
}

export class PaymentGatewayCursorItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() provider!: string;
  @ApiProperty({ enum: ['stripe', 'mpesa', 'paypal', 'manual'] }) type!: string;
  @ApiProperty() environment!: string;
  @ApiProperty() is_active!: boolean;
  @ApiProperty() is_enabled!: boolean;
  @ApiProperty() is_default!: boolean;
  @ApiProperty() is_test_mode!: boolean;
  @ApiProperty() is_configured!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
}

export class FeeReminderLogCursorItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  rule_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  student_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) sent_at!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) channel!: string | null;
  @ApiProperty() status!: string;
}

function pageOf<T>(item: new () => T, name: string) {
  class Page {
    @ApiProperty({ type: [item] }) data!: T[];
    @ApiProperty({ type: FinanceCursorPageMetaDto })
    meta!: FinanceCursorPageMetaDto;
  }
  Object.defineProperty(Page, 'name', { value: name });
  return Page;
}

export const SubscriptionInvoiceCursorPageDto = pageOf(
  SubscriptionInvoiceCursorItemDto,
  'SubscriptionInvoiceCursorPageDto',
);
export const SubscriptionPaymentCursorPageDto = pageOf(
  SubscriptionPaymentCursorItemDto,
  'SubscriptionPaymentCursorPageDto',
);
export const PaymentGatewayCursorPageDto = pageOf(
  PaymentGatewayCursorItemDto,
  'PaymentGatewayCursorPageDto',
);
export const FeeReminderLogCursorPageDto = pageOf(
  FeeReminderLogCursorItemDto,
  'FeeReminderLogCursorPageDto',
);

const PAGES = {
  invoice: SubscriptionInvoiceCursorPageDto,
  payment: SubscriptionPaymentCursorPageDto,
  gateway: PaymentGatewayCursorPageDto,
  reminderLog: FeeReminderLogCursorPageDto,
};

/** `@ApiOperation` plus the typed cursor-envelope 200 response. */
export const ApiCursorPage = (summary: string, kind: keyof typeof PAGES) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiOkResponse({ type: PAGES[kind] }),
  );
