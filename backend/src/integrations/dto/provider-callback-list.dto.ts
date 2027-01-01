import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PROVIDER_CALLBACK_RECEIPT_STATES } from '../provider-callback-receipt.helper';

/** Keyset page over the acting school's receipts, newest first. */
export class ApiProviderObservabilityReceiptListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9_-]+$/)
  cursor?: string;
}

export class ApiProviderObservabilityReceiptItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() provider_operation!: string;
  @ApiProperty({ enum: ['sandbox', 'production'] }) environment!: string;
  @ApiProperty({ enum: PROVIDER_CALLBACK_RECEIPT_STATES }) state!: string;
  @ApiProperty({ format: 'date-time' }) received_at!: string;
}

export class ApiProviderObservabilityReceiptPageDto {
  @ApiProperty({
    type: [ApiProviderObservabilityReceiptItemDto],
    maxItems: 100,
  })
  items!: ApiProviderObservabilityReceiptItemDto[];

  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
