import { ApiProperty } from '@nestjs/swagger';
import { INVOICE_STATUSES } from '../invoice-status';
import {
  FinanceGenerationPageMetaDto,
  PaymentExportPageItemDto,
} from './finance-paged-response.dto';

const FIXED_2 = '^\\d+\\.\\d{2}$';

export class InvoiceListNamedRelationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class InvoiceListStudentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty() admission_number!: string;
}

export class InvoiceListItemResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  fee_structure_id!: string | null;
  @ApiProperty() description!: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) quantity!: number;
  @ApiProperty({ type: String, pattern: FIXED_2 }) unit_price!: string;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  amount!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
}

export class InvoiceListPageItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) issue_date!: string;
  @ApiProperty({ type: String, format: 'date-time' }) due_date!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) subtotal!: string;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  discount_amount!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2 }) total_amount!: string;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
  amount_paid!: string | null;
  @ApiProperty({ type: String, pattern: FIXED_2, nullable: true })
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
  @ApiProperty({ type: InvoiceListStudentResponseDto })
  students!: InvoiceListStudentResponseDto;
  @ApiProperty({ type: InvoiceListNamedRelationDto, nullable: true })
  terms!: InvoiceListNamedRelationDto | null;
  @ApiProperty({ type: InvoiceListNamedRelationDto })
  academic_years!: InvoiceListNamedRelationDto;
  @ApiProperty({ type: () => [InvoiceListItemResponseDto] })
  invoiceItems!: InvoiceListItemResponseDto[];
}

export class InvoiceListPageMetaResponseDto {
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ deprecated: true }) hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true, deprecated: true })
  nextCursor!: string | null;
  @ApiProperty({ type: String, nullable: true }) prev_cursor!: string | null;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty({ type: String, format: 'date-time' }) timestamp!: string;
  @ApiProperty({ pattern: '^[a-f0-9]{32}$' }) generation!: string;
}

export class InvoiceListPageResponseDto {
  @ApiProperty({ enum: [true] }) success!: boolean;
  @ApiProperty({ type: () => [InvoiceListPageItemDto] })
  data!: InvoiceListPageItemDto[];
  @ApiProperty({ type: InvoiceListPageMetaResponseDto })
  meta!: InvoiceListPageMetaResponseDto;
}

export class PaymentListPageResponseDto {
  @ApiProperty({ type: () => [PaymentExportPageItemDto] })
  data!: PaymentExportPageItemDto[];
  @ApiProperty({ type: FinanceGenerationPageMetaDto })
  meta!: FinanceGenerationPageMetaDto;
}
