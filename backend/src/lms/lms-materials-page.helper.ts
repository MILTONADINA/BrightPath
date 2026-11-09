import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';

/** Hard ceiling and default for every materials page (INV-TRUTH-004). */
export const MATERIAL_MAX_PAGE_SIZE = 100;

export function clampMaterialLimit(limit?: number): number {
  return Math.min(Math.max(1, limit ?? MATERIAL_MAX_PAGE_SIZE), 100);
}

/**
 * Prisma paging arguments for one keyset page: limit+1 probe row plus the
 * `cursor`/`skip` for `after`. The caller's orderBy MUST end in the unique,
 * non-null `id`. Nullable earlier keys (display_order) are safe: Prisma's cursor
 * compares NULLs correctly (proved against PostgreSQL 16, see PR body).
 */
export function materialPagingArgs(limit?: number, after?: string) {
  const size = clampMaterialLimit(limit);
  return {
    limit: size,
    args: {
      ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
      take: size + 1,
    },
  };
}

export function emptyMaterialsPage(limit?: number) {
  return toCursorPage([], clampMaterialLimit(limit), 0);
}

// BigInt -> number (JSON cannot serialise BigInt), matching listDetailed.
export function toMaterialRow<T extends { file_size_bytes: bigint | null }>(
  row: T,
) {
  return {
    ...row,
    file_size_bytes:
      row.file_size_bytes == null ? null : Number(row.file_size_bytes),
  };
}
