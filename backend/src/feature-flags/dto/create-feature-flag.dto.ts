import {
  IsString,
  IsBoolean,
  IsOptional,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFeatureFlagDto {
  @ApiProperty({
    description: 'Unique key for the feature flag (kebab-case)',
    example: 'new-dashboard',
  })
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'key must be kebab-case (e.g. my-feature)',
  })
  key!: string;

  @ApiProperty({
    description: 'Human-readable name',
    example: 'New Dashboard',
  })
  @IsString()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Description of what this flag controls',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Whether the flag is enabled by default for all tenants',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  default_enabled?: boolean;
}
