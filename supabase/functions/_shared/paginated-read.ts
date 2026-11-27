import {
  assertMaterializationWithinLimit,
  EDGE_MATERIALIZATION_MAX_ROWS,
} from "./materialization-limit.ts";

type ReadPage<T> = { data: T[] | null; error: unknown };

export interface StableKeysetRow {
  id: string;
}

export type StableKeysetPageLoader<T> = (
  afterId: string | null,
  createdAtCutoff: string,
  pageSize: number,
) => PromiseLike<ReadPage<T>>;

export interface StableKeysetReadOptions {
  pageSize?: number;
  context?: string;
  limit?: number;
  /** Fixed across every pass and ID batch in one logical report. */
  createdAtCutoff?: string;
  /** At least two passes are required to prove one unchanged generation. */
  maxPasses?: number;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/**
 * Read an explicitly ordered PostgREST query past max_rows.
 *
 * INV-TRUTH-006: `pageSize` bounds the DATABASE page, NOT the accumulated
 * result. Without the ceiling below, every consumer of this helper materialised
 * a row count that is a pure function of tenant size or of a caller-supplied
 * range — get-attendance-report takes `start_date`/`end_date` straight from the
 * request body — with no error path between "complete array" and isolate death.
 * The ceiling is fixed here and is NOT reachable from a request; the `limit`
 * parameter exists so tests can exercise the enforcement branch.
 */
export async function fetchAllPaginatedRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<ReadPage<T>>,
  pageSize = 500,
  context = "Paginated edge read",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    throw new Error("Page size must be between 1 and 1000");
  }
  const rows: T[] = [];
  for (let from = 0;; from += pageSize) {
    const page = await loadPage(from, from + pageSize - 1);
    if (page.error) {
      throw new Error(
        `Paginated report query failed: ${errorText(page.error)}`,
      );
    }
    const batch = page.data ?? [];
    // Fail closed BEFORE the page enters memory, never after.
    assertMaterializationWithinLimit(rows.length, batch.length, context, limit);
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

function stableOptions(
  options: StableKeysetReadOptions,
): Required<StableKeysetReadOptions> {
  const pageSize = options.pageSize ?? 500;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    throw new Error("Page size must be between 1 and 1000");
  }
  const maxPasses = options.maxPasses ?? 3;
  if (!Number.isInteger(maxPasses) || maxPasses < 2 || maxPasses > 5) {
    throw new Error("Stable keyset reads require between 2 and 5 passes");
  }
  return {
    pageSize,
    context: options.context ?? "Stable keyset edge read",
    limit: options.limit ?? EDGE_MATERIALIZATION_MAX_ROWS,
    createdAtCutoff: options.createdAtCutoff ?? new Date().toISOString(),
    maxPasses,
  };
}

async function readKeysetPass<T extends StableKeysetRow>(
  loadPage: StableKeysetPageLoader<T>,
  options: Required<StableKeysetReadOptions>,
): Promise<T[]> {
  const rows: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    const page = await loadPage(
      afterId,
      options.createdAtCutoff,
      options.pageSize,
    );
    if (page.error) {
      throw new Error(
        `Stable report query failed: ${errorText(page.error)}`,
      );
    }
    const batch = page.data ?? [];
    if (batch.length > options.pageSize) {
      throw new Error(`${options.context} returned an oversized page`);
    }
    assertMaterializationWithinLimit(
      rows.length,
      batch.length,
      options.context,
      options.limit,
    );
    let priorId = afterId;
    for (const row of batch) {
      if (typeof row.id !== "string" || row.id.length === 0) {
        throw new Error(`${options.context} returned a row without an id`);
      }
      if (priorId !== null && row.id <= priorId) {
        throw new Error(
          `${options.context} must be ordered by a unique ascending id`,
        );
      }
      priorId = row.id;
    }
    rows.push(...batch);
    if (batch.length < options.pageSize) return rows;
    afterId = batch[batch.length - 1].id;
  }
}

function sameGeneration<T>(left: readonly T[], right: readonly T[]): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Assemble one report generation without offset drift.
 *
 * The caller MUST apply `created_at <= createdAtCutoff`, `id > afterId` when a
 * cursor is present, `ORDER BY id ASC`, and `LIMIT pageSize`. The fixed
 * request-start creation cutoff excludes later inserts; the unique keyset means
 * a concurrent delete cannot shift unseen rows across an offset. Because
 * updates and deletes can still alter membership, two consecutive full passes
 * must match. A changed pass is discarded and retried; persistent mutation
 * fails closed instead of publishing a mixed aggregate (INV-TRUTH-007).
 */
export async function fetchAllStableKeysetRows<T extends StableKeysetRow>(
  loadPage: StableKeysetPageLoader<T>,
  options: StableKeysetReadOptions = {},
): Promise<T[]> {
  const resolved = stableOptions(options);
  let previous: T[] | null = null;
  for (let pass = 0; pass < resolved.maxPasses; pass += 1) {
    const current = await readKeysetPass(loadPage, resolved);
    if (previous !== null && sameGeneration(previous, current)) return current;
    previous = current;
  }
  throw new Error(
    `${resolved.context} changed while it was read; refusing a mixed snapshot`,
  );
}

/** Stable keyset reads for large caller-derived ID sets under one cutoff. */
export async function fetchAllStableKeysetRowsByIdBatches<
  T extends StableKeysetRow,
>(
  ids: readonly string[],
  loadPage: (
    batchIds: readonly string[],
    afterId: string | null,
    createdAtCutoff: string,
    pageSize: number,
  ) => PromiseLike<ReadPage<T>>,
  batchSize = 100,
  options: StableKeysetReadOptions = {},
): Promise<T[]> {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500) {
    throw new Error("ID batch size must be between 1 and 500");
  }
  const resolved = stableOptions(options);
  const uniqueIds = [...new Set(ids.filter((id) => id.length > 0))];
  const readAllBatches = async (): Promise<T[]> => {
    const rows: T[] = [];
    for (let offset = 0; offset < uniqueIds.length; offset += batchSize) {
      const remaining = resolved.limit - rows.length;
      if (remaining < 1) {
        assertMaterializationWithinLimit(
          rows.length,
          1,
          resolved.context,
          resolved.limit,
        );
      }
      const batchIds = uniqueIds.slice(offset, offset + batchSize);
      const batchRows = await readKeysetPass(
        (afterId, cutoff, pageSize) =>
          loadPage(batchIds, afterId, cutoff, pageSize),
        { ...resolved, limit: remaining },
      );
      rows.push(...batchRows);
    }
    return rows;
  };

  let previous: T[] | null = null;
  for (let pass = 0; pass < resolved.maxPasses; pass += 1) {
    const current = await readAllBatches();
    if (previous !== null && sameGeneration(previous, current)) return current;
    previous = current;
  }
  throw new Error(
    `${resolved.context} changed while it was read; refusing a mixed snapshot`,
  );
}

/**
 * Exhaust a query whose caller-derived ID filter may itself be too large for a
 * safe PostgREST URL. Every ID batch is independently paged, while one shared
 * ceiling applies to the combined materialization.
 */
export async function fetchAllPaginatedRowsByIdBatches<T>(
  ids: readonly string[],
  loadPage: (
    batchIds: readonly string[],
    from: number,
    to: number,
  ) => PromiseLike<ReadPage<T>>,
  batchSize = 100,
  pageSize = 500,
  context = "Batched paginated edge read",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500) {
    throw new Error("ID batch size must be between 1 and 500");
  }
  const uniqueIds = [...new Set(ids.filter((id) => id.length > 0))];
  const rows: T[] = [];
  for (let offset = 0; offset < uniqueIds.length; offset += batchSize) {
    const remaining = limit - rows.length;
    if (remaining < 1) {
      assertMaterializationWithinLimit(rows.length, 1, context, limit);
    }
    const batch = uniqueIds.slice(offset, offset + batchSize);
    const batchRows = await fetchAllPaginatedRows(
      (from, to) => loadPage(batch, from, to),
      pageSize,
      context,
      remaining,
    );
    rows.push(...batchRows);
  }
  return rows;
}
