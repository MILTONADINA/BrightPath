import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-022 allocation picker (BP-PAYMENT-ALLOCATE-001): one outstanding invoice
 * of a learner, as GET /finance/students/:studentId/invoices/unpaid returns it.
 * Money fields are @db.Decimal and serialize as decimal strings.
 */
export class StudentOutstandingInvoiceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  invoice_number!: string;

  @ApiProperty({
    description: 'Invoice total, decimal string',
    example: '30000.00',
  })
  total_amount!: string;

  @ApiProperty({
    description:
      'Outstanding balance stored on issue, decimal string; null on an untouched legacy row',
    nullable: true,
    type: String,
  })
  balance!: string | null;

  @ApiProperty({
    description: 'Amount already paid, decimal string',
    nullable: true,
    type: String,
  })
  amount_paid!: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'KES' })
  currency!: string | null;

  @ApiProperty({
    format: 'date-time',
    description:
      'A @db.Date column; serialized as the ISO instant of that date at 00:00 UTC',
  })
  due_date!: string;

  @ApiProperty()
  status!: string;
}
