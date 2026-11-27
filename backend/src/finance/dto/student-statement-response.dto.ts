import { ApiProperty } from '@nestjs/swagger';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
} from './payment-response-vocabulary';

const FIXED_2 = '^\\d+\\.\\d{2}$';
const INVOICE_STATUSES = [
  'draft',
  'pending',
  'partial',
  'paid',
  'overdue',
  'cancelled',
  'refunded',
] as const;

export class StatementTermResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class StudentStatementInvoiceResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2 }) total_amount!: string;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  amount_paid!: string | null;
  @ApiProperty({ type: String, minLength: 3, maxLength: 3 })
  currency!: string;
  @ApiProperty({ enum: INVOICE_STATUSES }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) due_date!: string;
  @ApiProperty({ type: StatementTermResponseDto, nullable: true })
  terms!: StatementTermResponseDto | null;
}

export class StatementInvoiceSummaryResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() invoice_number!: string;
}

export class StudentStatementPaymentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  invoice_id!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2 }) amount!: string;
  @ApiProperty({ type: String, minLength: 3, maxLength: 3 })
  currency!: string;
  @ApiProperty({ enum: PAYMENT_RESPONSE_METHODS }) payment_method!: string;
  @ApiProperty({ type: String, nullable: true })
  payment_reference!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) payment_date!: string;
  @ApiProperty({ enum: PAYMENT_RESPONSE_STATUSES }) status!: string;
  @ApiProperty({ type: StatementInvoiceSummaryResponseDto, nullable: true })
  invoices!: StatementInvoiceSummaryResponseDto | null;
}

export class StatementCurrencyTotalResponseDto {
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalInvoiced!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalPaid!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) totalOutstanding!: string;
}

export class StudentStatementSummaryResponseDto {
  @ApiProperty({
    type: String,
    pattern: FIXED_2,
    nullable: true,
    description:
      'Scalar only when exactly one currency; otherwise null (FR-033)',
  })
  totalInvoiced!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalPaid!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalOutstanding!: string | null;
  @ApiProperty({ type: [String], minLength: 3, maxLength: 3 })
  currencies!: string[];
  @ApiProperty({ type: () => [StatementCurrencyTotalResponseDto] })
  byCurrency!: StatementCurrencyTotalResponseDto[];
}

export class StudentStatementSnapshotResponseDto {
  @ApiProperty({ type: () => [StudentStatementInvoiceResponseDto] })
  invoices!: StudentStatementInvoiceResponseDto[];
  @ApiProperty({ type: () => [StudentStatementPaymentResponseDto] })
  payments!: StudentStatementPaymentResponseDto[];
  @ApiProperty({ type: StudentStatementSummaryResponseDto })
  summary!: StudentStatementSummaryResponseDto;
}

export class StatementCoverageResponseDto {
  @ApiProperty({ enum: [false] }) capped!: false;
  @ApiProperty({ enum: [false] }) estimated!: false;
}

export class StatementAuthorizationResponseDto {
  @ApiProperty({ enum: ['tenant', 'school'] }) scope!: 'tenant' | 'school';
}

export class StudentStatementMetaResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 }) invoiceCount!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) paymentCount!: number;
  @ApiProperty({ enum: [true] }) complete!: true;
  @ApiProperty({ type: String, format: 'date-time' }) generatedAt!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description:
      'The single as-of point the cohort was read at (equals generatedAt)',
  })
  asOf!: string;
  @ApiProperty({
    type: String,
    pattern: '^[0-9a-f]{64}$',
    description:
      'Order-independent digest of tenant, student, authorization scope and row ids',
  })
  cohortId!: string;
  @ApiProperty({
    type: String,
    pattern: '^[0-9a-f]{64}$',
    description: 'SHA-256 digest of the exact invoice and payment rows read',
  })
  sourceVersion!: string;
  @ApiProperty({ type: [String], minLength: 3, maxLength: 3 })
  currencies!: string[];
  @ApiProperty({ type: StatementCoverageResponseDto })
  coverage!: StatementCoverageResponseDto;
  @ApiProperty({ type: StatementAuthorizationResponseDto })
  authorization!: StatementAuthorizationResponseDto;
}

export class StudentStatementResponseDto {
  @ApiProperty({ type: StudentStatementSnapshotResponseDto })
  data!: StudentStatementSnapshotResponseDto;
  @ApiProperty({ type: StudentStatementMetaResponseDto })
  meta!: StudentStatementMetaResponseDto;
}

export class StudentFinancialSummaryTotalsResponseDto {
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalInvoiced!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  totalPaid!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  balance!: string | null;
  @ApiProperty({ type: [String], minLength: 3, maxLength: 3 })
  currencies!: string[];
  @ApiProperty({ type: () => [StatementCurrencyTotalResponseDto] })
  byCurrency!: StatementCurrencyTotalResponseDto[];
}

export class StudentFinancialSummaryResponseDto {
  @ApiProperty({ type: () => [StudentStatementInvoiceResponseDto] })
  invoices!: StudentStatementInvoiceResponseDto[];
  @ApiProperty({ type: () => [StudentStatementPaymentResponseDto] })
  payments!: StudentStatementPaymentResponseDto[];
  @ApiProperty({ type: StudentFinancialSummaryTotalsResponseDto })
  summary!: StudentFinancialSummaryTotalsResponseDto;
}
