import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';

export const MANUAL_SETTLEMENT_METHODS = ['cash', 'bank_transfer'] as const;

/**
 * Issue invoices from one published fee policy version. Exactly one target is
 * required: a single student, or every enrolled student of a class section.
 */
export class IssueFeePolicyInvoicesDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Issue to this one student (set exactly one target).',
  })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Issue to every enrolled student of this class section (set exactly one target).',
  })
  @IsOptional()
  @IsUUID()
  class_section_id?: string;
}

/** Manual settlement of an open invoice (cash or bank). Money is an exact decimal string. */
export class ManualInvoiceSettlementDto {
  @ApiProperty({
    type: String,
    example: '250.00',
    description:
      'Amount settled, exact decimal string with two places. Refused above the outstanding balance.',
  })
  @IsString()
  @Matches(/^(0|[1-9]\d{0,12})\.\d{2}$/)
  amount!: string;

  @ApiProperty({
    enum: MANUAL_SETTLEMENT_METHODS,
    example: 'cash',
    description: 'How the payer settled the invoice.',
  })
  @IsIn(MANUAL_SETTLEMENT_METHODS)
  payment_method!: (typeof MANUAL_SETTLEMENT_METHODS)[number];

  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'The learner the payment is recorded against. Must be the invoice learner, or the settlement is refused.',
  })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    type: String,
    example: 'KES',
    description:
      'ISO 4217 currency the payer paid in. Must equal the invoice currency, or the settlement is refused.',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    type: String,
    example: 'BANK-REF-88231',
    description:
      'Receipt number (cash) or bank transfer reference (bank_transfer), 3 to 100 letters, digits, ".", "_", "/" or "-". Unique per school and payment method; a reused reference is refused.',
  })
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._/-]{1,98}[A-Za-z0-9]$/)
  receipt_or_bank_reference!: string;

  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-11-09',
    description:
      'The date the cash or bank amount was captured (YYYY-MM-DD, not in the future). It is the payment date.',
  })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  captured_date!: string;

  @ApiProperty({
    type: String,
    example: 'DEPOSIT-SLIP-0457',
    description:
      'Custody or evidence provenance: the receipt book page, deposit slip or bank statement line the entry was checked against. 3 to 200 characters.',
  })
  @IsString()
  @Length(3, 200)
  evidence_reference!: string;
}
