import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

/** FR-016 / FR-022: a disclosure grant for one exact purpose and recipient pair. */
export class RecordDisclosureGrantDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry with the same key returns the same grant row.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({
    maxLength: 64,
    description: 'Approved purpose code (for example transfer)',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  purpose_code!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Opaque identifier of the recipient',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  recipient_id!: string;

  @ApiProperty({
    enum: ['granted', 'withdrawn'],
    description:
      'withdrawn refuses new disclosure for this exact pair; prior rows are kept',
  })
  @IsIn(['granted', 'withdrawn'])
  status!: 'granted' | 'withdrawn';
}

/** FR-016: the requester selects purpose, recipient and transcript type. */
export class SelectTranscriptRequestDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  purpose_code!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  recipient_id!: string;

  @ApiProperty({ enum: ['official', 'unofficial'] })
  @IsIn(['official', 'unofficial'])
  transcript_type!: 'official' | 'unofficial';
}
