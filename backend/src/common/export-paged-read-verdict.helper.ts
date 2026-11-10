/**
 * Feature 52 (BPB-API-COHORT-EXPORT) FR-007, pure and non-activating. A paged
 * read of a frozen cohort must be checked page by page against the snapshot
 * digests captured at SNAPSHOT_BOUND. A changed page or a changed row count is
 * a typed conflict; a capped result is labelled partial with truncation
 * evidence. Mixed-source bytes are never produced.
 */

/** Working label; LB-11 registers the final code in error-codes.ts. */
export const SNAPSHOT_CONFLICT_LABEL = 'EXPORT.SNAPSHOT.CONFLICT';

export interface PagedReadPage {
  /** Digest of the page's rows captured at SNAPSHOT_BOUND. */
  snapshotDigest: string;
  /** Digest of the same page read during generation. */
  readDigest: string;
  rowCount: number;
}

export interface PagedReadVerdict {
  verdict: 'COMPLETE' | 'CONFLICT' | 'PARTIAL';
  conflictLabel?: typeof SNAPSHOT_CONFLICT_LABEL;
  truncation: {
    truncated: boolean;
    rowCount: number;
    rowCap: number;
  };
}

/**
 * Compares every page with the frozen snapshot. The first changed page or a
 * row count that differs from the snapshot wins as a CONFLICT and produces no
 * bytes; a complete but over-cap read is PARTIAL, never COMPLETE.
 */
export function verdictForPagedRead(input: {
  snapshotRowCount: number;
  pages: readonly PagedReadPage[];
  rowCap: number;
}): PagedReadVerdict {
  const rowCount = input.pages.reduce((sum, p) => sum + p.rowCount, 0);
  const truncation = {
    truncated: rowCount > input.rowCap,
    rowCount,
    rowCap: input.rowCap,
  };
  const pageChanged = input.pages.some(
    (p) => p.readDigest !== p.snapshotDigest,
  );
  if (pageChanged || rowCount !== input.snapshotRowCount) {
    return {
      verdict: 'CONFLICT',
      conflictLabel: SNAPSHOT_CONFLICT_LABEL,
      truncation,
    };
  }
  if (truncation.truncated) {
    return { verdict: 'PARTIAL', truncation };
  }
  return { verdict: 'COMPLETE', truncation };
}
