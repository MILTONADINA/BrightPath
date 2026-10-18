import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDateString,
  Matches,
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
      'Operator-managed invoice status. Payment-derived and terminal states use dedicated payment/refund/cancel flows.',
    example: 'overdue',
    enum: PATCHABLE_INVOICE_STATUSES,
  })
  @IsOptional()
  @Transform(({ value }): unknown =>
    typeof value === 'string' ? normalizeInvoiceStatus(value) : value,
  )
  @IsIn(PATCHABLE_INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Due calendar day (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  due_date?: string;

  @ApiPropertyOptional({ description: 'Notes', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
