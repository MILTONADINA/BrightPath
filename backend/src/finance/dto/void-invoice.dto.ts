import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional } from 'class-validator';

/**
 * Void / write off an invoice. The portal posts { metadata } — the
 * void verb has exactly one valid outcome (status:'cancelled'), so the target
 * status is NOT client-supplied: a void must never be able to set a money-bearing
 * status ('paid'/'partial'/'refunded'…) on an invoice with amount_paid=0, which
 * would forge a falsely-paid invoice and inflate collection dashboards.
 * The metadata (voided_reason / voided_at) is folded into the invoice `notes`
 * column, since the invoices table has no JSON metadata field.
 */
export class VoidInvoiceDto {
  @ApiPropertyOptional({
    description: 'Void context (reason / timestamp), persisted into notes',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
