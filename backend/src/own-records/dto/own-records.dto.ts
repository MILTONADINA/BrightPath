import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class OwnRecordPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of the page' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class OwnRecordInvoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ format: 'date' }) issue_date!: string;
  @ApiProperty({ format: 'date' }) due_date!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({ description: 'Exact decimal' }) total_amount!: string;
  @ApiProperty({ description: 'Exact decimal' }) amount_paid!: string;
}

export class OwnRecordInvoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [OwnRecordInvoiceDto], maxItems: 100 })
  items!: OwnRecordInvoiceDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class OwnRecordPaymentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() receipt_number!: string;
  @ApiProperty({ format: 'date' }) payment_date!: string;
  @ApiProperty() payment_method!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
  @ApiProperty({ description: 'Exact decimal' }) amount!: string;
}

export class OwnRecordPaymentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [OwnRecordPaymentDto], maxItems: 100 })
  items!: OwnRecordPaymentDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class OwnRecordChildDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() display_name!: string;
  @ApiProperty() admission_number!: string;
}

export class OwnRecordChildPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [OwnRecordChildDto], maxItems: 100 })
  items!: OwnRecordChildDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
