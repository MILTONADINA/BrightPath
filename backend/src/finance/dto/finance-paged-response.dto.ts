import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
  REFUND_RESPONSE_STATUSES,
} from './payment-response-vocabulary';

const FIXED_2 = '^-?\\d+\\.\\d{2}$';
const EXACT_MONEY = '^(?:0|[1-9]\\d*)(?:\\.\\d{1,2})?$';

export class FinanceGenerationPageMetaDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty({ pattern: '^[a-f0-9]{32}$' }) generation!: string;
}

/**
 * US-52.1 / FR-002: `page_count` is this page only; `cohort_total` is the
 * authoritative count of the scoped set read in the same snapshot as the rows.
 * Money-bearing totals would also carry `currency`; these lists total counts.
 */
export class FinanceCohortPageMetaDto extends FinanceGenerationPageMetaDto {
  @ApiProperty({ minimum: 0, maximum: 100 }) page_count!: number;
  @ApiProperty({ minimum: 0 }) cohort_total!: number;
  @ApiProperty({ enum: ['SNAPSHOT'] }) completeness!: 'SNAPSHOT';
  @ApiProperty({ type: String, format: 'date-time' }) as_of!: string;
  @ApiProperty({ pattern: '^[a-f0-9]{64}$' }) scope_digest!: string;
}

export class FeeReminderRuleResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: ['before_due', 'on_due', 'after_due'] })
  trigger_type!: string;
  @ApiProperty({ minimum: 0, maximum: 365 }) days_offset!: number;
  @ApiPropertyOptional({ format: 'uuid' }) message_template_id?: string;
  @ApiProperty({ type: [String], enum: ['email', 'sms', 'whatsapp'] })
  channels!: string[];
  @ApiProperty() is_enabled!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
}

export class FeeReminderRulesPageMetaDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 0 }) activeTotal!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty({ pattern: '^[a-f0-9]{32}$' }) generation!: string;
}

export class FeeReminderRulesPageResponseDto {
  @ApiProperty({ type: () => [FeeReminderRuleResponseDto] })
  data!: FeeReminderRuleResponseDto[];
  @ApiProperty({ type: FeeReminderRulesPageMetaDto })
  meta!: FeeReminderRulesPageMetaDto;
}

export class RefundPaymentSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() receipt_number!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) amount!: string;
  @ApiProperty({ enum: PAYMENT_RESPONSE_METHODS }) payment_method!: string;
  @ApiProperty({ type: String, format: 'date-time' }) payment_date!: string;
  @ApiProperty({ enum: PAYMENT_RESPONSE_STATUSES }) status!: string;
}

export class FinanceStudentSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() admission_number!: string;
}

export class RefundPageItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) amount!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  refund_method!: string | null;
  @ApiProperty({ enum: REFUND_RESPONSE_STATUSES }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  requested_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  processed_date!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
  @ApiProperty({ type: RefundPaymentSummaryDto })
  payments!: RefundPaymentSummaryDto;
  @ApiProperty({ type: FinanceStudentSummaryDto })
  students!: FinanceStudentSummaryDto;
}

/** Direct row returned by refund mutation endpoints before relation expansion. */
export class RefundMutationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) amount!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: String, nullable: true })
  refund_method!: string | null;
  @ApiProperty({ enum: REFUND_RESPONSE_STATUSES }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  requested_by!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  processed_date!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
}

export class RefundPageResponseDto {
  @ApiProperty({ type: () => [RefundPageItemDto] }) data!: RefundPageItemDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
}

export class PaymentInvoiceSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() invoice_number!: string;
}

export class PaymentExportPageItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() receipt_number!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  invoice_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  guardian_id!: string | null;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) amount!: string;
  @ApiProperty({ enum: PAYMENT_RESPONSE_METHODS }) payment_method!: string;
  @ApiProperty({ type: String, nullable: true })
  payment_reference!: string | null;
  @ApiProperty({ type: String, nullable: true })
  phone_number!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) payment_date!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  processed_by!: string | null;
  @ApiProperty({ enum: PAYMENT_RESPONSE_STATUSES }) status!: string;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  metadata!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({
    type: String,
    minLength: 3,
    maxLength: 3,
    nullable: true,
  })
  currency!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
  @ApiProperty({ type: FinanceStudentSummaryDto })
  students!: FinanceStudentSummaryDto;
  @ApiProperty({ type: PaymentInvoiceSummaryDto, nullable: true })
  invoices!: PaymentInvoiceSummaryDto | null;
}

export class PaymentExportPageResponseDto {
  @ApiProperty({ type: () => [PaymentExportPageItemDto] })
  data!: PaymentExportPageItemDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
}

export class TermCurrencyTotalDto {
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalExpected!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalCollected!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalOutstanding!: string;
  @ApiProperty({ type: String, pattern: '^\\d+\\.\\d$' })
  collectionRate!: string;
}

export class TermInvoiceResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true })
  invoice_number!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2 }) total_amount!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) amount_paid!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, format: 'date' }) due_date!: string;
  @ApiProperty() student_name!: string;
  @ApiProperty() admission_number!: string;
}

export class TermFinancialReportResponseDto {
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalExpected!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalCollected!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalOutstanding!: string | null;
  @ApiProperty({ minimum: 0 }) paidCount!: number;
  @ApiProperty({ minimum: 0 }) pendingCount!: number;
  @ApiProperty({ minimum: 0 }) overdueCount!: number;
  @ApiProperty({
    type: String,
    minLength: 3,
    maxLength: 3,
    nullable: true,
  })
  currency!: string | null;
  @ApiProperty() mixedCurrency!: boolean;
  @ApiProperty({ type: String, nullable: true })
  collectionRate!: string | null;
  @ApiProperty({ type: () => [TermCurrencyTotalDto] })
  currencyTotals!: TermCurrencyTotalDto[];
  @ApiProperty({ type: () => [TermInvoiceResponseDto] })
  invoices!: TermInvoiceResponseDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
}
