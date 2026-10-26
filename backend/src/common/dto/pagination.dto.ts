import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * Query strings are text: `5abc` must not be read as 5. Only a plain run of
 * digits becomes a number; anything else is left as-is so `@IsInt()` rejects it.
 */
export function strictQueryInt(value: unknown): unknown {
  return typeof value === 'string' && /^\d+$/.test(value)
    ? Number.parseInt(value, 10)
    : value;
}

/**
 * Shared pagination query DTO (Batch 2.0)
 *
 * Usage in controllers:
 *   @Get()
 *   findAll(@Query() query: PaginationQueryDto) { ... }
 *
 * Supports cursor-based (after/before) and offset-based (page) pagination.
 * Cursor-based is preferred for mobile/sync. Offset-based for admin dashboards.
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => strictQueryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Cursor for forward pagination (opaque string from previous response)',
  })
  @IsOptional()
  @IsString()
  after?: string;

  @ApiPropertyOptional({
    description: 'Cursor for backward pagination',
  })
  @IsOptional()
  @IsString()
  before?: string;

  @ApiPropertyOptional({
    description:
      'Page number (1-based) — use for offset pagination on admin screens',
    type: 'integer',
    minimum: 1,
    maximum: 100000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  // R65: cap page so a huge value can't emit an unbounded SQL OFFSET
  // (skip = (page-1)*limit) → a full sorted scan on every offset-paginated list.
  @Max(100000)
  @Transform(({ value }) => strictQueryInt(value))
  page?: number;

  @ApiPropertyOptional({
    description: 'Sort field and direction (e.g., created_at:desc)',
    example: 'created_at:desc',
  })
  @IsOptional()
  @Matches(/^[a-z_]+:(asc|desc)$/, {
    message: 'Sort must be in format field_name:asc or field_name:desc',
  })
  sort?: string = 'created_at:desc';
}
