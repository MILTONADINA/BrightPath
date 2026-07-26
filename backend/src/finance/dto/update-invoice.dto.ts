import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDateString,
  MaxLength,
  IsIn,
} from 'class-validator';
import {
  PATCHABLE_INVOICE_STATUSES,
  normalizeInvoiceStatus,
} from '../invoice-status';

// Swagger previously collapsed this documented PATCH payload into the
// financial controller's undecorated schema, hiding due_date and status.
export class FinanceUpdateInvoiceDto {
  @ApiPropertyOptional({
    description:
      'Invoice status. Terminal states (cancelled, refunded) must go through the dedicated cancel/void endpoints, not this generic PATCH.',
    example: 'paid',
    enum: PATCHABLE_INVOICE_STATUSES,
  })
  @IsOptional()
  @Transform(({ value }): unknown =>
    typeof value === 'string' ? normalizeInvoiceStatus(value) : value,
  )
  @IsIn(PATCHABLE_INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Due date (ISO string)' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
