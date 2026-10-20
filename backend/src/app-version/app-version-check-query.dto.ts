import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, Matches, MaxLength } from 'class-validator';
import { STRICT_VERSION } from './app-version.helpers';

export const APP_VERSION_PLATFORMS = [
  'android',
  'ios',
  'windows',
  'macos',
  'unknown',
] as const;

/** Longest accepted `currentVersion`; the regex alone is unbounded. */
export const APP_VERSION_MAX_LENGTH = 32;

/**
 * Query for GET /app/version-check (public endpoint — validate every input).
 * `platform` is REQUIRED: an omitted platform must not silently select the
 * fallback minimum version on the force-update gate (INV-CONTRACT-038).
 */
export class VersionCheckQueryDto {
  @ApiProperty({
    enum: APP_VERSION_PLATFORMS,
    description: 'Target platform of the calling app',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsIn(APP_VERSION_PLATFORMS)
  platform!: (typeof APP_VERSION_PLATFORMS)[number];

  @ApiProperty({
    example: '1.2.3',
    description: 'Strict MAJOR.MINOR.PATCH version of the installed app',
    pattern: STRICT_VERSION.source,
    maxLength: APP_VERSION_MAX_LENGTH,
  })
  @MaxLength(APP_VERSION_MAX_LENGTH)
  @Matches(STRICT_VERSION, {
    message: 'currentVersion must use strict MAJOR.MINOR.PATCH format',
  })
  currentVersion!: string;
}
