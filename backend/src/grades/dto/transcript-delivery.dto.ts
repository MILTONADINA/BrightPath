import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * FR-017: a delivery record names what was delivered and to whom. It has no
 * outcome field: a client cannot assert that the recipient accepted or relied
 * on the transcript. Outcome evidence comes only from an authenticated source.
 */
export class RecordTranscriptDeliveryDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry with the same key returns the same delivery record.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Approved purpose code (for example transfer or scholarship)',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  purpose_code!: string;

  @ApiProperty({
    maxLength: 200,
    description:
      'Opaque identifier of the recipient the transcript was delivered to',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  recipient_id!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When the transcript was delivered',
  })
  @IsDateString()
  delivered_at!: string;
}
