import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, Matches } from 'class-validator';

export const PLATFORM_INVOICE_PATCH_STATUSES = [
  'pending',
  'cancelled',
] as const;

/** Platform-owned edits for the subscription-invoice model. */
export class PlatformSubscriptionInvoiceUpdateDto {
  @ApiPropertyOptional({
    enum: PLATFORM_INVOICE_PATCH_STATUSES,
    description:
      'Operator-owned state only. Paid is derived from a recorded payment; overdue is derived from the tenant-local due day.',
  })
  @IsOptional()
  @IsIn(PLATFORM_INVOICE_PATCH_STATUSES)
  status?: (typeof PLATFORM_INVOICE_PATCH_STATUSES)[number];

  @ApiPropertyOptional({ description: 'Due calendar day (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due_date?: string;
}
