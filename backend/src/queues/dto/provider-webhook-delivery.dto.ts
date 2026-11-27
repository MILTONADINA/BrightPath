import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

/** Delivery-history keyset page (FR-013): school scope, at most 100 rows. */
export class WebhookDeliveryHistoryQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/** Replay a bounded set (<= 100) of FAILED deliveries under their identity. */
export class WebhookReplayDeliveriesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  delivery_ids!: string[];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Redacted history row: no payload, no secret, no URL path or query. */
export class WebhookDeliveryHistoryRowDto {
  @ApiProperty({ format: 'uuid' }) delivery_id!: string;
  @ApiProperty({ format: 'uuid' }) event_id!: string;
  @ApiProperty() event_type!: string;
  @ApiProperty() attempt!: number;
  @ApiProperty({
    enum: ['PENDING', 'IN_FLIGHT', 'DELIVERED', 'FAILED', 'CANCELLED'],
  })
  status!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) status_class!:
    string | null;
  @ApiProperty() indeterminate!: boolean;
  @ApiPropertyOptional({ nullable: true }) latency_ms!: number | null;
  @ApiPropertyOptional({ type: String, nullable: true }) next_attempt_at!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  signing_key_id!: string | null;
}

/** Keyset page of recorded sandbox case results (FR-012). */
export class ProviderSandboxRecordsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
