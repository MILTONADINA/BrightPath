import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Partial update of a user's locale/display preferences. All fields optional so
 * the portal can PATCH a single setting (e.g. just the locale) at a time.
 */
export class UpdateLocalePreferenceDto {
  @ApiPropertyOptional({
    description: 'BCP-47 / app locale code',
    example: 'fr',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;

  @ApiPropertyOptional({
    description: 'IANA timezone',
    example: 'Africa/Lagos',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({
    description: 'Date format pattern',
    example: 'DD/MM/YYYY',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  date_format?: string;

  @ApiPropertyOptional({ description: 'Time format', example: '24h' })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  time_format?: string;
}
