import {
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PATCHABLE_INVOICE_STATUSES } from '../finance/invoice-status';
import { IsPositiveMoney } from './financial-money.decorator';
import { RefuseInvoiceCollection } from './invoice-collection-refusal.decorator';

// R21-02: the contract is a single scalar `amount`. The service
// (financial-fees.createInvoice → buildInvoiceCreateData) anchors
// total_amount/balance on `amount` and DERIVES academic_year_id server-side
// from the tenant's current academic year — the client never sends a NOT-NULL
// FK that the whitelist pipe would strip (which previously 500'd every call),
// and student_id is validated in-tenant before the create (R9-07 parity).
export class CreateInvoiceDto {
  @ApiProperty({ format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  @ApiProperty({ type: String, example: '1250.00' })
  @IsNotEmpty()
  @IsPositiveMoney()
  amount!: string;
  // @IsDateString → 400 on a non-date instead of an Invalid Date → Prisma 500.
  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  due_date?: string;
  // INV-CONTRACT-007 / INV-VERIFY-013: buildInvoiceCreateData writes this into
  // invoice_items.description VARCHAR(255); the bound belongs on every writer.
  @IsOptional()
  @ApiPropertyOptional({ maxLength: 255 })
  @IsString()
  @MaxLength(255)
  description?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  fee_structure_id?: string;
  // R71-03: optional client-supplied idempotency key (a UUID the
  // client/offline-replay mints once per logical "create this invoice" intent).
  // When present the service stamps the new row's PK with it and short-circuits
  // a replay to the already-persisted row — so a retry / double-click / offline
  // re-send can never double-bill the student. Absent it the service still falls
  // back to a natural-key existence check (see buildInvoiceCreateData).
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  client_request_id?: string;
}

export class UpdateInvoiceDto {
  // Client PATCH may set only operator-managed states. Payment-derived
  // paid/partial and terminal cancelled/refunded states use dedicated flows.
  @ApiPropertyOptional({ enum: PATCHABLE_INVOICE_STATUSES })
  @IsOptional()
  @IsIn(PATCHABLE_INVOICE_STATUSES)
  status?: string;
  @ApiProperty({
    required: false,
    type: String,
    example: '1250.00',
    deprecated: true,
    description:
      'This field is refused; collection is recorded through the payment and receipt operations.',
  })
  @RefuseInvoiceCollection()
  // No emitted class field: the validator distinguishes omission from presence.
  declare amount_paid?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
