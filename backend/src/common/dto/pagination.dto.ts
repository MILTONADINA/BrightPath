import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from './query-int.transform';
import { PAGE_WINDOW_MAX_PAGE } from './page-window.dto';
import { MutuallyExclusiveWith } from '../validation/cross-field.decorators';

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
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Cursor for forward pagination (opaque string from previous response)',
  })
  @IsOptional()
  @IsString()
  // FR-005: a cursor and an offset page are different pagination modes; mixing them is rejected, never reinterpreted.
  @MutuallyExclusiveWith(['page'])
  after?: string;

  @ApiPropertyOptional({
    description: 'Cursor for backward pagination',
  })
  @IsOptional()
  @IsString()
  @MutuallyExclusiveWith(['page'])
  before?: string;

  @ApiPropertyOptional({
    description:
      'Page number (1-based) — use for offset pagination on admin screens',
    type: 'integer',
    minimum: 1,
    maximum: PAGE_WINDOW_MAX_PAGE,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  // R65: cap page so a huge value can't emit an unbounded SQL OFFSET
  // (skip = (page-1)*limit) → a full sorted scan on every offset-paginated list.
  @Max(PAGE_WINDOW_MAX_PAGE)
  @Transform(({ value }) => queryInt(value))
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

/**
 * Offset-only pagination (`limit` + `page`) for list routes whose service
 * does not implement cursors or a client-chosen sort. Extending
 * `PaginationQueryDto` would publish `after`/`before`/`sort` that the service
 * ignores, so a client following a cursor would get the same page again; with
 * the global `forbidNonWhitelisted` pipe those keys are refused (400) instead.
 */
export class OffsetPaginationQueryDto extends OmitType(PaginationQueryDto, [
  'after',
  'before',
  'sort',
] as const) {}
