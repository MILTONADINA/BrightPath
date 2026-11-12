import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const PREVIEW_CHANNELS = ['email', 'sms'] as const;
export type PreviewChannel = (typeof PREVIEW_CHANNELS)[number];

/**
 * Body for POST /communication/preview-checks (features/feature-09 FR-002,
 * FR-017). The caller submits the text it intends to send so the platform can
 * record the preview-minimisation decision before any provider effect.
 */
export class CreatePreviewCheckDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'School the message is sent for',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: PREVIEW_CHANNELS })
  @IsIn(PREVIEW_CHANNELS)
  channel!: PreviewChannel;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Email subject. Required for the email channel.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @ApiProperty({ minLength: 1, maxLength: 10000 })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;
}

export class PreviewCheckResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ enum: PREVIEW_CHANNELS })
  channel!: PreviewChannel;

  @ApiProperty({ enum: ['allowed', 'refused'] })
  decision!: 'allowed' | 'refused';

  @ApiProperty({
    type: [String],
    description:
      'Sensitive-detail category names only; never the matched text.',
  })
  categories!: string[];

  @ApiProperty({
    type: [String],
    description: 'Every category the minimisation gate evaluated.',
  })
  checked_categories!: string[];

  @ApiProperty({ description: 'Characters of text the preview surface shows' })
  preview_chars!: number;

  @ApiProperty({
    enum: ['GSM-7', 'UCS-2'],
    nullable: true,
    description:
      'SMS only: encoding the body is sent in (3GPP TS 23.038). Null for email.',
  })
  sms_encoding!: 'GSM-7' | 'UCS-2' | null;

  @ApiProperty({
    nullable: true,
    description:
      'SMS only: segments the body is sent as. Null for email. The approved segment budget is not yet configured, so this is measured, not judged.',
  })
  sms_segments!: number | null;

  @ApiProperty({
    nullable: true,
    description: 'SMS only: UTF-8 byte length of the body. Null for email.',
  })
  sms_utf8_bytes!: number | null;

  @ApiProperty({
    description: 'True when the intent had already been recorded',
  })
  replayed!: boolean;
}
