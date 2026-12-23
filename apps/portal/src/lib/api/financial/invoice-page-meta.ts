import { isWireNonNegativeInteger, isWireRecord } from './wire-response-validation';

/** Internal query metadata; the HTTP spelling is decoded exactly once below. */
export interface InvoicePageMeta {
  hasMore: boolean;
  nextCursor: string | null;
  limit: number;
  generation: string;
  total?: number;
}

/** API_DESIGN_SPEC section 1: cursor metadata does not require a total count. */
export function decodeInvoicePageMeta(value: unknown): InvoicePageMeta | null {
  if (!isWireRecord(value)) return null;
  const cursor = value.next_cursor;
  if (
    'hasMore' in value || 'nextCursor' in value ||
    typeof value.has_more !== 'boolean' ||
    !(cursor === null || (typeof cursor === 'string' && cursor.length > 0 && cursor.length <= 2048)) ||
    value.has_more !== (typeof cursor === 'string') ||
    !isWireNonNegativeInteger(value.limit) || value.limit < 1 || value.limit > 100 ||
    typeof value.generation !== 'string' || !/^[a-f0-9]{32}$/.test(value.generation) ||
    (value.total !== undefined && !isWireNonNegativeInteger(value.total))
  ) return null;
  return {
    hasMore: value.has_more,
    nextCursor: cursor,
    limit: value.limit,
    generation: value.generation,
    ...(value.total === undefined ? {} : { total: value.total }),
  };
}
