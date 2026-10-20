import { Type, applyDecorators } from '@nestjs/common';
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

const pageClasses = new Map<Type<unknown>, Type<unknown>>();

/**
 * `{ data, meta }` page class whose `data` is typed to `Row`, so the OpenAPI
 * schema (and the TypeScript and Dart clients generated from it) carry the real
 * row shape instead of an opaque object. One class per row type, named
 * `<Row>Page` (a `Dto` suffix on the row is dropped).
 */
export function idKeysetPageOf<Row>(row: Type<Row>): Type<unknown> {
  const cached = pageClasses.get(row);
  if (cached) return cached;
  class Page {
    data!: Row[];
    meta!: IdKeysetPageMetaDto;
  }
  Object.defineProperty(Page, 'name', {
    value: `${row.name.replace(/Dto$/, '')}Page`,
  });
  ApiProperty({ type: [row], description: 'Rows ordered by id ascending' })(
    Page.prototype,
    'data',
  );
  ApiProperty({ type: IdKeysetPageMetaDto })(Page.prototype, 'meta');
  pageClasses.set(row, Page);
  return Page;
}

/**
 * Documents a LIVE_KEYSET list behind SupabaseGuard + RolesGuard: the typed
 * page envelope, the 400 for a bad query and the 401/403 the guards answer.
 */
export function ApiIdKeysetPage<Row>(
  description: string,
  row: Type<Row>,
  forbidden = 'Role or school scope does not authorize this list',
) {
  return applyDecorators(
    ApiOkResponse({ description, type: idKeysetPageOf(row) }),
    ApiResponse({ status: 400, description: 'Invalid limit or cursor' }),
    ApiResponse({ status: 401, description: 'Unauthorized' }),
    ApiResponse({ status: 403, description: forbidden }),
  );
}
