import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** FR-019: mint one short-lived retrieval capability for an issuance. */
export class MintRetrievalCapabilityDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;
}

/**
 * FR-019: record that a physical copy was handed over. The recipient reference is an
 * opaque label (for example a receipt number); no personal data is required here.
 */
export class RecordTranscriptCustodyDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Opaque recipient or receipt reference',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  recipient_ref!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When the receipt was signed',
  })
  @IsDateString()
  receipt_at!: string;
}
