import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Record the outcome of one notification attempt for an issued offer (FR-004).
 * The result is recorded from the provider adapter or sandbox; this route makes
 * no provider call. `accepted` with a `receipt_id` is the only way to record
 * `delivered`.
 */
export class RecordOfferDeliveryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same delivery record.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Notification channel name as configured for the adapter.',
  })
  @IsString()
  @Length(1, 64)
  channel!: string;

  @ApiProperty({ description: 'Whether the provider accepted the message.' })
  @IsBoolean()
  accepted!: boolean;

  @ApiPropertyOptional({
    maxLength: 255,
    description: 'Provider receipt id; required for a delivered result.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 255)
  receipt_id?: string;
}
