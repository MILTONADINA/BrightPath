import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDateString,
  MaxLength,
  IsIn,
} from 'class-validator';
import { INVOICE_STATUSES, normalizeInvoiceStatus } from '../invoice-status';

export class UpdateInvoiceDto {
  @ApiPropertyOptional({
    description: 'Invoice status',
    example: 'paid',
    enum: INVOICE_STATUSES,
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeInvoiceStatus(value) : value,
  )
  @IsIn(INVOICE_STATUSES)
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
