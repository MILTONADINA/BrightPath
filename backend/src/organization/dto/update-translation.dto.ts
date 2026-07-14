import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Body for updating an existing i18n translation override. All fields are
 * optional; only the provided ones are merged into the stored record.
 */
export class UpdateTranslationDto {
  @ApiPropertyOptional({ description: 'Translation key', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  key?: string;

  @ApiPropertyOptional({
    description: 'BCP-47 language code (e.g. en, sw, fr)',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(10)
  language?: string;

  @ApiPropertyOptional({ description: 'Translated value', maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  value?: string;
}
