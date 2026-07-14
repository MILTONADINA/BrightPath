import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Body for creating an i18n translation override. There is no dedicated
 * translations table, so overrides are persisted inside the tenant's
 * `settings.translations` JSON array — the widths below are self-imposed sanity
 * caps (no VarChar column backs them).
 */
export class CreateTranslationDto {
  @ApiProperty({ description: 'Translation key', maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  key!: string;

  @ApiProperty({ description: 'BCP-47 language code (e.g. en, sw, fr)' })
  @IsString()
  @MinLength(2)
  @MaxLength(10)
  language!: string;

  @ApiProperty({ description: 'Translated value', maxLength: 5000 })
  @IsString()
  @MaxLength(5000)
  value!: string;
}
