import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  IsOptional,
  ValidateNested,
  IsDateString,
  IsArray,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CLIENT_AUTHORED_INVOICE_STATUSES } from '../invoice-status';

// F-018: every monetary field is bounded to (0.01 .. 10,000,000) with at most
// two decimal places, mirroring finance/dto/create-payment.dto.ts:41-42. Without
// these bounds a negative/absurd/sub-cent amount flows straight into
// invoices.service.ts:54-61 and corrupts the ledger. MONEY_MAX is the shared cap.
const MONEY_MAX = 10_000_000;

export class InvoiceItemDto {
  @ApiProperty({ description: 'Line item description', example: 'Tuition Fee' })
  @IsNotEmpty()
  @IsString()
  description!: string;

  @ApiProperty({ description: 'Line item amount', example: 15000 })
  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'amount must be at least 0.01' })
  @Max(MONEY_MAX, { message: 'amount cannot exceed 10,000,000' })
  amount!: number;

  @ApiPropertyOptional({ description: 'Fee profile UUID for this line item' })
  @IsOptional()
  @IsUUID()
  fee_profile_id?: string;

  @ApiPropertyOptional({ description: 'Quantity', example: 1 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'quantity cannot be negative' })
  @Max(MONEY_MAX, { message: 'quantity cannot exceed 10,000,000' })
  quantity?: number;

  @ApiPropertyOptional({ description: 'Unit price', example: 15000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'unit_price must be at least 0.01' })
  @Max(MONEY_MAX, { message: 'unit_price cannot exceed 10,000,000' })
  unit_price?: number;
}

export class CreateInvoiceWithItemsDto {
  @ApiProperty({
    description: 'Unique invoice number',
    example: 'INV-2026-001',
    maxLength: 100,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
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
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'subtotal cannot be negative' })
  @Max(MONEY_MAX, { message: 'subtotal cannot exceed 10,000,000' })
  subtotal?: number;

  @ApiPropertyOptional({ description: 'Discount amount', example: 2000 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'discount_amount cannot be negative' })
  @Max(MONEY_MAX, { message: 'discount_amount cannot exceed 10,000,000' })
  discount_amount?: number;

  @ApiPropertyOptional({
    description: 'Total amount after discounts',
    example: 28000,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'total_amount cannot be negative' })
  @Max(MONEY_MAX, { message: 'total_amount cannot exceed 10,000,000' })
  total_amount?: number;

  @ApiPropertyOptional({
    description: 'Operator-managed invoice status',
    example: 'pending',
    enum: CLIENT_AUTHORED_INVOICE_STATUSES,
  })
  @IsOptional()
  @IsIn(CLIENT_AUTHORED_INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  // R72-13: optional client-minted idempotency key. CreateInvoiceDialog mints a
  // FRESH invoice_number per submit (INV-${Date.now()}), so @@unique([tenant_id,
  // invoice_number]) NEVER collides on a double-click / offline-replay and the
  // student gets double-billed. When the client supplies a stable UUID here, the
  // service stamps it as the row's PK so a replay collides on the PK (durable
  // backstop) and short-circuits idempotently to the existing invoice. Mirrors
  // financial/CreateInvoiceDto.client_request_id (R71-03).
  @ApiPropertyOptional({
    description:
      'Client-minted idempotency key (UUID). Sent once per logical create; a ' +
      'retry/replay with the same value returns the existing invoice instead of ' +
      'billing the student twice.',
  })
  @IsOptional()
  @IsUUID()
  client_request_id?: string;

  @ApiPropertyOptional({
    description: 'Invoice line items',
    type: [InvoiceItemDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items?: InvoiceItemDto[];
}
