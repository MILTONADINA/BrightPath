import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsIn,
  IsArray,
  ArrayMaxSize,
  IsDateString,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';

/** Query params for the visitor-log list endpoint. */
export class ListVisitorsDto {
  @ApiPropertyOptional({ description: 'Free-text search on visitor name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ description: 'Max rows (1–100)', default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Query params for the gate-pass list endpoint. */
export class ListGatePassesDto {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: ['pending', 'approved', 'rejected', 'used'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'approved', 'rejected', 'used'])
  status?: string;
}

/** Query params for the incidents list endpoint. */
export class ListIncidentsDto {
  @ApiPropertyOptional({ description: 'Max rows (1–100)', default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Stable keyset page for a complete tenant API-key inventory. */
export class ListApiKeysDto {
  @ApiPropertyOptional({ description: 'Last API-key UUID from the prior page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ description: 'Page size (1–100)', default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Body for creating a tenant API key. */
export class CreateApiKeyDto {
  @ApiProperty({ description: 'Human-readable name for the key' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Permission scopes', type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  permissions!: string[];

  @ApiPropertyOptional({ description: 'Requests-per-hour rate limit' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: api_keys.rate_limit_per_hour is int4;
  // reject an overflow before creating the credential row.
  @Max(1_000_000)
  rate_limit?: number;

  @ApiPropertyOptional({ description: 'ISO expiry timestamp' })
  @IsOptional()
  // R62-03: @IsDateString (not @IsString) — the service does
  // `new Date(input.expires_at)` and persists it to the api_keys.expires_at
  // DateTime column, so a non-date string would write an Invalid Date and make
  // Prisma throw an unhandled 500 instead of a clean 400. Mirrors the sibling
  // clinic/immunization/security-ops ISO-timestamp DTOs.
  @IsDateString()
  expires_at?: string;
}
