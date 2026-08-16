import {
  IsString,
  IsBoolean,
  IsOptional,
  IsObject,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ========== AI Settings ==========

export class UpsertAISettingsDto {
  @ApiProperty({
    description: 'AI feature key',
    maxLength: 100,
    example: 'homework_generation',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  feature_key!: string;

  @ApiPropertyOptional({ description: 'Whether the feature is enabled' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;

  @ApiPropertyOptional({
    description: 'AI provider name',
    maxLength: 100,
    example: 'openai',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  provider?: string;

  @ApiPropertyOptional({
    description: 'AI model name',
    maxLength: 100,
    example: 'gpt-4',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({ description: 'Provider-specific settings object' })
  @IsOptional()
  @IsObject()
  settings?: object;

  @ApiPropertyOptional({ description: 'Usage limits configuration' })
  @IsOptional()
  @IsObject()
  usage_limits?: object;
}

// ========== Detailed AI Settings ==========

/**
 * Per-tenant detailed AI feature flags. Stored as a single ai_settings row
 * (feature_key='detailed') with these flags persisted in its `settings` JSON.
 * All fields optional so the portal can PATCH a single toggle.
 */
export class UpdateAISettingsDetailedDto {
  @ApiPropertyOptional({ description: 'AI summaries feature enabled' })
  @IsOptional()
  @IsBoolean()
  summaries_enabled?: boolean;

  @ApiPropertyOptional({ description: 'AI templates feature enabled' })
  @IsOptional()
  @IsBoolean()
  templates_enabled?: boolean;

  @ApiPropertyOptional({ description: 'AI heuristics feature enabled' })
  @IsOptional()
  @IsBoolean()
  heuristics_enabled?: boolean;

  @ApiPropertyOptional({ description: 'OCR feature enabled' })
  @IsOptional()
  @IsBoolean()
  ocr_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Speech (TTS/STT) feature enabled' })
  @IsOptional()
  @IsBoolean()
  speech_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Study-aids feature enabled' })
  @IsOptional()
  @IsBoolean()
  study_aids_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Student privacy mode enabled' })
  @IsOptional()
  @IsBoolean()
  student_privacy_mode?: boolean;

  @ApiPropertyOptional({
    description: 'Default text-to-speech language code',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  default_tts_language?: string;

  @ApiPropertyOptional({
    description: 'Default speech-to-text language code',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  default_stt_language?: string;
}

// ========== Admission Number Settings ==========

export class UpsertAdmissionNumberSettingsDto {
  @ApiPropertyOptional({
    description: 'Admission number prefix',
    maxLength: 20,
    example: 'ADM',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  prefix?: string;

  @ApiPropertyOptional({
    description: 'Admission number suffix',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  suffix?: string;

  @ApiPropertyOptional({
    description: 'Starting number for the sequence',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  // R71: cap under int4 (2147483647) with headroom for the +1 increment — else
  // a huge start/current_number overflows on write or on the next admission.
  @Max(2_000_000_000)
  start_number?: number;

  @ApiPropertyOptional({
    description: 'Current number in the sequence',
    minimum: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  // R71: cap under int4 with +1 headroom (see start_number) — else the next
  // claimNextAdmissionNumber increment overflows and 500s every admission.
  @Max(2_000_000_000)
  current_number?: number;

  @ApiPropertyOptional({
    description: 'Zero-padding length',
    minimum: 1,
    maximum: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  padding?: number;

  @ApiPropertyOptional({
    description: 'Format template string',
    maxLength: 100,
    example: '{prefix}{number}{suffix}',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  format?: string;
}

// ========== SMS Settings ==========

export class UpsertSmsSettingsDto {
  @ApiProperty({
    description: 'SMS provider name',
    maxLength: 100,
    example: 'africas_talking',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  provider!: string;

  @ApiPropertyOptional({
    description: 'API key for the SMS provider',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  api_key?: string;

  @ApiPropertyOptional({
    description: 'Sender ID for outgoing messages',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sender_id?: string;

  @ApiPropertyOptional({ description: 'Whether SMS integration is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Maximum number of SMS per day',
    minimum: 1,
    maximum: 100000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  daily_limit?: number;
}

// ========== M-Pesa Settings ==========

export class UpsertMpesaSettingsDto {
  @ApiProperty({ description: 'M-Pesa consumer key', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  consumer_key!: string;

  // Optional so the documented preserve-on-empty edit flow works: the service
  // only writes the secret when present, and GET strips it — so a re-config with
  // a blank secret must NOT 400 (mirrors api_key in SMS/WhatsApp DTOs).
  @ApiPropertyOptional({
    description: 'M-Pesa consumer secret',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  consumer_secret?: string;

  @ApiPropertyOptional({ description: 'M-Pesa passkey', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  passkey?: string;

  @ApiPropertyOptional({
    description: 'M-Pesa environment (sandbox or production)',
    maxLength: 50,
    example: 'sandbox',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  environment?: string;

  @ApiPropertyOptional({ description: 'M-Pesa shortcode', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  shortcode?: string;

  @ApiPropertyOptional({ description: 'Enable M-Pesa charge initiation' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

// ========== WhatsApp Settings ==========

export class UpsertWhatsappSettingsDto {
  @ApiPropertyOptional({
    description: 'WhatsApp provider name',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  provider?: string;

  @ApiPropertyOptional({ description: 'API key for WhatsApp', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  api_key?: string;

  @ApiPropertyOptional({
    description: 'Phone number ID from provider',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone_number_id?: string;

  @ApiPropertyOptional({
    description: 'WhatsApp Business Account ID',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  business_account_id?: string;

  @ApiPropertyOptional({
    description: 'Whether WhatsApp integration is active',
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
