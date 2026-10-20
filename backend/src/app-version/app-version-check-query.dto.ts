import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { STRICT_VERSION } from './app-version.helpers';

/** Query for GET /app/version-check (public endpoint — validate every input). */
export class VersionCheckQueryDto {
  @ApiProperty({
    required: false,
    enum: ['android', 'ios', 'windows', 'macos', 'unknown'],
    description: 'Target platform of the calling app',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  platform?: string;

  @ApiProperty({
    example: '1.2.3',
    description: 'Strict MAJOR.MINOR.PATCH version of the installed app',
  })
  @IsString()
  @MaxLength(32)
  @Matches(STRICT_VERSION, {
    message: 'currentVersion must use strict MAJOR.MINOR.PATCH format',
  })
  currentVersion!: string;
}
