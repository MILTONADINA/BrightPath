import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  ValidateNested,
  IsDateString,
  IsArray,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import { INVOICE_STATUSES } from '../invoice-status';

export class InvoiceItemDto {
  @ApiProperty({ description: 'Line item description', example: 'Tuition Fee' })
  @IsNotEmpty()
  @IsString()
  description!: string;

  @ApiProperty({ description: 'Line item amount', example: 15000 })
  @IsNotEmpty()
  @IsNumber()
  amount!: number;

  @ApiPropertyOptional({ description: 'Fee profile UUID for this line item' })
  @IsOptional()
  @IsUUID()
  fee_profile_id?: string;

  @ApiPropertyOptional({ description: 'Quantity', example: 1 })
  @IsOptional()
  @IsNumber()
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit price', example: 15000 })
  @IsOptional()
  @IsNumber()
  unit_price?: number;
}

export class CreateInvoiceWithItemsDto {
  @ApiProperty({
    description: 'Unique invoice number',
    example: 'INV-2026-001',
  })
  @IsNotEmpty()
  @IsString()
  invoice_number!: string;

  @ApiProperty({
    description: 'Student UUID',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Academic year UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsNotEmpty()
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ description: 'Term UUID' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiProperty({ description: 'Invoice issue date', example: '2026-03-01' })
  @IsNotEmpty()
  @IsDateString()
  issue_date!: string;

  @ApiProperty({ description: 'Invoice due date', example: '2026-03-31' })
  @IsNotEmpty()
  @IsDateString()
  due_date!: string;

  @ApiPropertyOptional({
    description: 'Subtotal before discounts',
    example: 30000,
  })
  @IsOptional()
  @IsNumber()
  subtotal?: number;

  @ApiPropertyOptional({ description: 'Discount amount', example: 2000 })
  @IsOptional()
  @IsNumber()
  discount_amount?: number;

  @ApiPropertyOptional({
    description: 'Total amount after discounts',
    example: 28000,
  })
  @IsOptional()
  @IsNumber()
  total_amount?: number;

  @ApiPropertyOptional({
    description: 'Invoice status',
    example: 'pending',
    enum: INVOICE_STATUSES,
  })
  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Invoice line items',
    type: [InvoiceItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items?: InvoiceItemDto[];
}
