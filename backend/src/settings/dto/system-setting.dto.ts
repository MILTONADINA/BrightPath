import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsObject,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';

/**
 * Body for POST /settings/system. tenant_id is intentionally NOT trusted from
 * the body — it is derived from the caller's JWT. The portal sends a flat
 * key/value pair; it is stored in system_settings under the "general" category.
 */
export class UpsertSystemSettingDto {
  @ApiProperty({ description: 'Setting key (unique within the category).' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  setting_key!: string;

  @ApiProperty({ description: 'Arbitrary JSON value for the setting.' })
  @IsObject()
  setting_value!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Grouping category for the setting (defaults to "general").',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;
}
