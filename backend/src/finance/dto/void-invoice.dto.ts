import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional } from 'class-validator';
import { INVOICE_STATUSES } from '../invoice-status';

/**
 * Void / write off an invoice. The portal posts { status, metadata } — the
 * status is constrained to the canonical vocabulary and the metadata
 * (voided_reason / voided_at) is folded into the invoice `notes` column, since
 * the invoices table has no JSON metadata field.
 */
export class VoidInvoiceDto {
  @ApiPropertyOptional({
    description: 'Target status',
    enum: INVOICE_STATUSES,
    default: 'cancelled',
  })
  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({
    description: 'Void context (reason / timestamp), persisted into notes',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
