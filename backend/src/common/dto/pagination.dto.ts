import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from './query-int.transform';
import { PAGE_WINDOW_MAX_PAGE } from './page-window.dto';
import { MutuallyExclusiveWith } from '../validation/cross-field.decorators';

/** Feature 53 FR-003: same bound as CursorListQueryDto's opaque cursor. */
export const PAGINATION_CURSOR_MAX_LENGTH = 2048;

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
    maxLength: 2048,
    description:
      'Cursor for forward pagination (opaque string from previous response)',
    maxLength: PAGINATION_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  // FR-003: opaque cursors share the cursor-list bound; longer is rejected, never cut.
  @MaxLength(PAGINATION_CURSOR_MAX_LENGTH)
  // FR-005: a cursor and an offset page are different pagination modes; mixing them is rejected, never reinterpreted.
  @MutuallyExclusiveWith(['page'])
  after?: string;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'Cursor for backward pagination',
    maxLength: PAGINATION_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(PAGINATION_CURSOR_MAX_LENGTH)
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
