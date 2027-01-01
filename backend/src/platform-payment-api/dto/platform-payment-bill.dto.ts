import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsUUID } from 'class-validator';

const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.toLowerCase() : value;

export class PlatformBillParamDto {
  @ApiProperty({ format: 'uuid' })
  @Transform(lower)
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ format: 'uuid' })
  @Transform(lower)
  @IsUUID()
  schoolId!: string;
}

/** The amount, currency and provider are never request fields. */
export class PublishPlatformQuoteDto {
  @ApiProperty({ format: 'uuid', description: 'One intent, one effect' })
  @IsUUID()
  intent_id!: string;
}

export class PlatformBillDto {
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty() school_name!: string;
  @ApiProperty({ format: 'uuid' }) invoice_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty({ type: String, format: 'date' }) due_date!: string;
  @ApiProperty({ enum: ['USD', 'KES'] }) currency!: 'USD' | 'KES';
  @ApiProperty({
    type: String,
    description: 'Exact minor units as a decimal string',
  })
  due_minor!: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The payment already published for this bill',
  })
  payment_id!: string | null;
}

export class PlatformBillListDto {
  @ApiProperty({ type: [PlatformBillDto], maxItems: 100 })
  items!: PlatformBillDto[];
}
