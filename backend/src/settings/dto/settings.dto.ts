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
  start_number?: number;

  @ApiPropertyOptional({
    description: 'Current number in the sequence',
    minimum: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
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

  @ApiProperty({ description: 'M-Pesa consumer secret', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  consumer_secret!: string;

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
