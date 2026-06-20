import {
  IsBoolean,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Typed consent preferences — replaces the dangerous `{ consents: any }`.
 * Each field represents a specific consent category.
 */
export class ConsentPreferencesDto {
  @ApiPropertyOptional({ description: 'Consent for marketing communications' })
  @IsOptional()
  @IsBoolean()
  marketing?: boolean;

  @ApiPropertyOptional({
    description: 'Consent for analytics and usage tracking',
  })
  @IsOptional()
  @IsBoolean()
  analytics?: boolean;

  @ApiPropertyOptional({
    description: 'Consent for sharing data with third-party services',
  })
  @IsOptional()
  @IsBoolean()
  third_party?: boolean;

  @ApiPropertyOptional({
    description: 'Consent for receiving push notifications',
  })
  @IsOptional()
  @IsBoolean()
  push_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Consent for receiving SMS messages' })
  @IsOptional()
  @IsBoolean()
  sms?: boolean;

  @ApiPropertyOptional({
    description: 'Consent for receiving email communications',
  })
  @IsOptional()
  @IsBoolean()
  email?: boolean;
}

export class UpdateConsentsDto {
  @ApiProperty({
    description: 'Consent preferences object',
    type: ConsentPreferencesDto,
  })
  @IsObject()
  @ValidateNested()
  @Type(() => ConsentPreferencesDto)
  consents!: ConsentPreferencesDto;
}

export class UpdateAccessibilityPreferencesDto {
  @ApiPropertyOptional({
    description: 'Enable high contrast mode',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  high_contrast?: boolean;

  @ApiPropertyOptional({
    description: 'Reduce motion and animations',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  reduce_motion?: boolean;

  @ApiPropertyOptional({ description: 'Use larger text sizes', default: false })
  @IsOptional()
  @IsBoolean()
  large_text?: boolean;

  @ApiPropertyOptional({
    description: 'Optimize layout for screen readers',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  screen_reader_optimized?: boolean;
}
