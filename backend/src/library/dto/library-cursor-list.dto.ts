import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const LIBRARY_LIST_MAX_LIMIT = 100;
export const LIBRARY_LIST_DEFAULT_LIMIT = 25;

/**
 * FR-002 (BP-GLOBAL-AC-002) / CLAUDE.md pagination rule: every target library
 * list is cursor-paginated with a page size of 1..100 (default 25). The cursor is
 * opaque and bounded; an invalid one is refused by the cursor decoder (400).
 */
export class LibraryCursorListQueryDto {
  @ApiPropertyOptional({
    description: 'Page size (1..100, default 25)',
    minimum: 1,
    maximum: LIBRARY_LIST_MAX_LIMIT,
    default: LIBRARY_LIST_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LIBRARY_LIST_MAX_LIMIT)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor returned as nextCursor by the previous page',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;
}

/** Copies may be listed for one title; the filter is a bounded UUID. */
export class LibraryCopyListQueryDto extends LibraryCursorListQueryDto {
  @ApiPropertyOptional({ description: 'Title ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  title_id?: string;

  /** FR-006 desk lookup: the exact copy identifier scanned or typed. */
  @ApiPropertyOptional({
    description: 'Exact copy identifier (desk lookup)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  copy_identifier?: string;
}
