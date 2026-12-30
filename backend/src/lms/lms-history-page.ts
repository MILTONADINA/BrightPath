import { Type as TransformType } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import type { Type } from '@nestjs/common';

/** Version histories are append-only, so a page is keyed by version number. */
export const LMS_HISTORY_PAGE_MAX = 100;

export class LmsHistoryWindowDto {
  @ApiPropertyOptional({ minimum: 1, maximum: LMS_HISTORY_PAGE_MAX })
  @IsOptional()
  @TransformType(() => Number)
  @IsInt()
  @Min(1)
  @Max(LMS_HISTORY_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 2147483647,
    description: 'Return versions older than this one (the last nextAfter)',
  })
  @IsOptional()
  @TransformType(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  after?: number;
}

export interface HistoryWindow {
  limit?: number;
  after?: number;
}

export const historyLimit = ({ limit }: HistoryWindow) =>
  Math.min(Math.max(limit ?? LMS_HISTORY_PAGE_MAX, 1), LMS_HISTORY_PAGE_MAX);

/** The version filter of a page; none for the newest page. */
export const olderThan = ({ after }: HistoryWindow) =>
  after === undefined ? undefined : { lt: after };

export interface HistoryPage<T> {
  pagination: 'LIVE_KEYSET';
  items: T[];
  nextAfter: number | null;
}

/** `probed` holds up to one row more than the page, newest first. */
export function historyPage<T extends { version: number }>(
  probed: T[],
  limit: number,
): HistoryPage<T> {
  const items = probed.slice(0, limit);
  return {
    pagination: 'LIVE_KEYSET',
    items,
    nextAfter: probed.length > limit ? items[items.length - 1].version : null,
  };
}

/** The response class of one history; extend it to give the schema a name. */
export function historyPageDto<T>(item: Type<T>) {
  class HistoryPageDto {
    @ApiProperty({ enum: ['LIVE_KEYSET'] })
    pagination!: 'LIVE_KEYSET';

    @ApiProperty({ type: [item], maxItems: LMS_HISTORY_PAGE_MAX })
    items!: T[];

    @ApiProperty({ nullable: true, type: Number })
    nextAfter!: number | null;
  }
  return HistoryPageDto;
}
