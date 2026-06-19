import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  IsIn,
  Min,
  MaxLength,
} from 'class-validator';

/**
 * Body for PATCH /platform/rate-limits/:id. Rate-limit configs are cache-backed
 * (no per-row DB table), so this patches the matching item in the cached array.
 */
export class UpdateRateLimitConfigDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  endpoint_key?: string;

  @ApiPropertyOptional({ description: 'Max requests per window' })
  @IsOptional()
  @IsInt()
  @Min(1)
  max_requests?: number;

  @ApiPropertyOptional({ description: 'Window length in seconds' })
  @IsOptional()
  @IsInt()
  @Min(1)
  window_seconds?: number;

  @ApiPropertyOptional({ enum: ['ip', 'tenant', 'user'] })
  @IsOptional()
  @IsIn(['ip', 'tenant', 'user'])
  scope?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
