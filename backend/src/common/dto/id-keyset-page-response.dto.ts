import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiResponse } from '@nestjs/swagger';

export class IdKeysetPageMetaDto {
  @ApiProperty({ minimum: 0, description: 'Size of the whole authorised set' })
  total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Pass as `after` to read the next page; null on the last page',
  })
  nextCursor!: string | null;
}

/** `{ data, meta }` keyset page; rows are described by the route summary. */
export class IdKeysetPageResponseDto {
  @ApiProperty({ type: [Object], description: 'Rows ordered by id ascending' })
  data!: Record<string, unknown>[];
  @ApiProperty({ type: IdKeysetPageMetaDto }) meta!: IdKeysetPageMetaDto;
}

/** Documents a LIVE_KEYSET list: typed page envelope plus the 400 for a bad query. */
export function ApiIdKeysetPage(description: string) {
  return applyDecorators(
    ApiOkResponse({ description, type: IdKeysetPageResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid limit or cursor' }),
  );
}
