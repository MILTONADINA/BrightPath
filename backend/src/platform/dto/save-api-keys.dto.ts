import {
  IsArray,
  ValidateNested,
  IsString,
  IsBoolean,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Mirrors the persisted API-key entity that GET /platform/api-keys returns, so
// the portal's GET -> mutate -> PUT replace-list flow validates. Only `name` is
// required; every other field is optional metadata the client round-trips back
// (id, key_prefix, permissions, timestamps, is_active, usage_count). `key` is
// optional because persisted rows expose only key_prefix, never the secret.
export class ApiKeyItemDto {
  @ApiPropertyOptional({ description: 'Persisted API key id' })
  @IsString()
  @IsOptional()
  id?: string;

  @ApiProperty({ description: 'Name of the API key' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: 'The API key secret value (create only)',
  })
  @IsString()
  @IsOptional()
  key?: string;

  @ApiPropertyOptional({
    description: 'Non-secret prefix of the persisted key',
  })
  @IsString()
  @IsOptional()
  key_prefix?: string;

  @ApiPropertyOptional({
    description: 'Permission scopes granted to the key',
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  permissions?: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Last time the key was used (ISO 8601)',
  })
  @IsString()
  @IsOptional()
  last_used_at?: string | null;

  @ApiPropertyOptional({ description: 'Creation timestamp (ISO 8601)' })
  @IsString()
  @IsOptional()
  created_at?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Expiry timestamp (ISO 8601)',
  })
  @IsString()
  @IsOptional()
  expires_at?: string | null;

  @ApiPropertyOptional({ description: 'Whether the key is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Whether the API key is enabled' })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ description: 'Number of times the key has been used' })
  @IsNumber()
  @IsOptional()
  usage_count?: number;

  /**
   * SERVER-COMPUTED, READ-ONLY. GET /platform/api-keys stamps this onto every
   * item (PLATFORM_API_KEY_ENFORCEMENT) and the portal round-trips the whole
   * served array back here on add / disable / delete, so it must be declared or
   * the global forbidNonWhitelisted pipe 400s the entire screen — the same
   * precedent as attendance-session.dto.ts. Whatever a client sends is dropped
   * by sanitiseApiKeysForStorage before persistence and recomputed on read; it
   * can never be authored.
   */
  @ApiPropertyOptional({
    description:
      'Server-computed and read-only: whether this key can authenticate a ' +
      'request. Accepted so the GET response can be sent back unchanged; the ' +
      'submitted value is ignored.',
    readOnly: true,
  })
  @IsBoolean()
  @IsOptional()
  authenticates_requests?: boolean;
}

export class SaveApiKeysDto {
  @ApiProperty({
    description: 'List of API keys to save',
    type: [ApiKeyItemDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApiKeyItemDto)
  keys!: ApiKeyItemDto[];
}
