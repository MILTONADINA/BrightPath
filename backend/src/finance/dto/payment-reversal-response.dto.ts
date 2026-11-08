import { ApiProperty } from '@nestjs/swagger';

/**
 * The payment_reversals row as returned by the reversal request, approve and
 * reject operations. Money is an exact decimal string; the enum values are the
 * closed CHECK sets of the append-only ledger.
 */
export class PaymentReversalResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  organization_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  payment_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({
    type: String,
    example: '1234.56',
    description: 'Exact money as a decimal string',
  })
  amount!: string;

  @ApiProperty({ example: 'KES', minLength: 3, maxLength: 3 })
  currency!: string;

  @ApiProperty({ enum: ['cash', 'cheque', 'bank_transfer'] })
  payment_method!: string;

  @ApiProperty({ maxLength: 500 })
  reason!: string;

  @ApiProperty({ enum: ['requested', 'applied', 'rejected'] })
  status!: string;

  @ApiProperty({ description: 'Caller-supplied idempotency key' })
  idempotency_key!: string;

  @ApiProperty({ description: 'SHA-256 digest of the request facts' })
  request_digest!: string;

  @ApiProperty({ format: 'uuid' })
  requested_by!: string;

  @ApiProperty({ format: 'uuid', type: String, nullable: true })
  decided_by!: string | null;

  @ApiProperty({ format: 'date-time', type: String, nullable: true })
  decided_at!: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: 500 })
  decision_note!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}
