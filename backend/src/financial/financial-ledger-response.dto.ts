import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IdentityPayerItemRefusalDto } from '../identity/learner-relationship-payer-items.helper';
import { FinanceGenerationPageMetaDto } from '../finance/dto/finance-paged-response.dto';
import { INVOICE_STATUSES } from '../finance/invoice-status';
import {
  PAYMENT_RESPONSE_METHODS,
  PAYMENT_RESPONSE_STATUSES,
} from '../finance/dto/payment-response-vocabulary';

const EXACT_MONEY = '^-?\\d+(?:\\.\\d{1,2})?$';

export class FinancialStudentProfileResponseDto {
  @ApiProperty({ type: String, nullable: true }) full_name!: string | null;
}

export class FinancialStudentIdentityResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() admission_number!: string;
  @ApiProperty({ type: FinancialStudentProfileResponseDto, nullable: true })
  profiles!: FinancialStudentProfileResponseDto | null;
}

export class FinancialInvoiceItemResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  fee_structure_id!: string | null;
  @ApiProperty() description!: string;
  @ApiProperty({ type: 'integer', nullable: true }) quantity!: number | null;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) unit_price!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY, nullable: true })
  amount!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
}

export class FinancialInvoiceScalarResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) issue_date!: string;
  @ApiProperty({ type: String, format: 'date-time' }) due_date!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) subtotal!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY, nullable: true })
  discount_amount!: string | null;
  @ApiProperty({ type: String, pattern: EXACT_MONEY }) total_amount!: string;
  @ApiProperty({ type: String, pattern: EXACT_MONEY, nullable: true })
  amount_paid!: string | null;
  @ApiProperty({ type: String, pattern: EXACT_MONEY, nullable: true })
  balance!: string | null;
  @ApiProperty({ enum: INVOICE_STATUSES }) status!: string;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  issued_date!: string | null;
  @ApiProperty({ type: String, minLength: 3, maxLength: 3, nullable: true })
  currency!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
}

export class FinancialInvoicePageItemResponseDto extends FinancialInvoiceScalarResponseDto {
  @ApiProperty({ type: FinancialStudentIdentityResponseDto })
  students!: FinancialStudentIdentityResponseDto;
  @ApiProperty({ type: () => [FinancialInvoiceItemResponseDto] })
  invoiceItems!: FinancialInvoiceItemResponseDto[];
}

export class FinancialInvoicePageResponseDto {
  @ApiProperty({ type: () => [FinancialInvoicePageItemResponseDto] })
  data!: FinancialInvoicePageItemResponseDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
  @ApiPropertyOptional({
    type: () => [IdentityPayerItemRefusalDto],
    description:
      'FR-021 / US-21.9: per-item payer refusals, present only for an end-user payer read with identity.relationships ON.',
  })
  payer_item_refusals?: IdentityPayerItemRefusalDto[];
}

export class FinancialPaymentPageItemResponseDto {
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
  @ApiProperty({ type: String, nullable: true }) phone_number!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) payment_date!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  processed_by!: string | null;
  @ApiProperty({ enum: PAYMENT_RESPONSE_STATUSES }) status!: string;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  metadata!: Record<string, unknown> | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, minLength: 3, maxLength: 3, nullable: true })
  currency!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
  @ApiProperty({ type: FinancialStudentIdentityResponseDto })
  students!: FinancialStudentIdentityResponseDto;
  @ApiProperty({ type: FinancialInvoiceScalarResponseDto, nullable: true })
  invoices!: FinancialInvoiceScalarResponseDto | null;
}

export class FinancialPaymentPageResponseDto {
  @ApiProperty({ type: () => [FinancialPaymentPageItemResponseDto] })
  data!: FinancialPaymentPageItemResponseDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
}
