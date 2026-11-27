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
  Matches,
  IsArray,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CLIENT_AUTHORED_INVOICE_STATUSES } from '../invoice-status';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsDateOnOrAfter } from '../../common/is-date-on-or-after.decorator';

// F-018: every monetary field is bounded to (0.01 .. 10,000,000) with at most
// two decimal places, mirroring finance/dto/create-payment.dto.ts:41-42. Without
// these bounds a negative/absurd/sub-cent amount flows straight into
// invoices.service.ts:54-61 and corrupts the ledger. MONEY_MAX is the shared cap.
const MONEY_MAX = 10_000_000;

export class InvoiceItemDto {
  @ApiProperty({ description: 'Line item description', example: 'Tuition Fee' })
  @IsNotEmpty()
  @IsString()
  // INV-CONTRACT-007 / INV-VERIFY-013: invoice_items.description is
  // VARCHAR(255); accepting a longer item made the nested create fail as a 500.
  @MaxLength(255)
  description!: string;

  @ApiProperty({
    description: 'Exact decimal line item amount',
    example: '15000.00',
    type: String,
  })
  @IsNotEmpty()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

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

  @ApiPropertyOptional({
    description: 'Exact decimal unit price',
    example: '15000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0.01', max: '10000000' })
  unit_price?: string;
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
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  issue_date!: string;

  @ApiProperty({ description: 'Invoice due date', example: '2026-03-31' })
  @IsNotEmpty()
  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateOnOrAfter('issue_date', {
    message: 'due_date must be on or after issue_date',
  })
  due_date!: string;

  @ApiPropertyOptional({
    description: 'Subtotal before discounts',
    example: '30000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  subtotal?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal discount amount',
    example: '2000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  discount_amount?: string;

  @ApiPropertyOptional({
    description: 'Total amount after discounts',
    example: '28000.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  total_amount?: string;

  @ApiPropertyOptional({
    description: 'Operator-managed invoice status',
    example: 'pending',
    enum: CLIENT_AUTHORED_INVOICE_STATUSES,
  })
  @IsOptional()
  @IsIn(CLIENT_AUTHORED_INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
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
