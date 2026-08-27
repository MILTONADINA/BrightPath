import { Transform, type TransformFnParams } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class FinanceQuarantinePageQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }: TransformFnParams): unknown => {
    if (typeof value === 'number') return value;
    const text = String(value);
    return /^\d+$/.test(text) ? Number(text) : value; // justified: DTO validates this bounded pagination count, never money.
  })
  limit = 25;

  @ApiPropertyOptional({ description: 'Opaque generation-bound cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  after?: string;
}

export class FinanceQuarantineRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  student_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({
    example: '100.00',
    description: 'Untrusted stored ledger amount; may itself be quarantined',
  })
  amount!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'KES',
    description: 'Untrusted stored unit; not authenticated provider truth',
  })
  currency!: string | null;
  @ApiProperty() payment_method!: string;
  @ApiProperty({ type: String, nullable: true })
  payment_reference!: string | null;
  @ApiProperty({ enum: ['completed'] }) status!: 'completed';
  @ApiProperty({ enum: [true] }) needs_review!: true;
  @ApiProperty() review_reason!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  original_invoice_id!: string | null;
  @ApiProperty({ format: 'date-time' }) quarantined_at!: string;
}

export class FinanceQuarantinePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty() generation!: string;
}

export class FinanceQuarantinePageDto {
  @ApiProperty({ type: [FinanceQuarantineRowDto] })
  data!: FinanceQuarantineRowDto[];

  @ApiProperty({ type: FinanceQuarantinePageMetaDto })
  meta!: FinanceQuarantinePageMetaDto;
}
