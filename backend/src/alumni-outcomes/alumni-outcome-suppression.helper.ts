import { PLATFORM_MIN_COHORT } from './alumni-metric-definition.helper';

/**
 * LB-08-SUPPRESSION: one platform rule applied identically to rows, counts,
 * totals, exports, caches and error messages. A cell below the threshold is
 * withheld (deny mode: no number), and complementary suppression withholds a
 * further cells until the withheld cells together cannot be derived as a
 * small number by subtracting the disclosed cells from the disclosed total.
 */
export interface CountCell {
  key: string;
  count: number;
}

export interface DisclosedCell {
  key: string;
  count: number | null;
  suppressed: boolean;
  reason: 'BELOW_MIN_COHORT' | 'COMPLEMENTARY' | null;
}

export function effectiveThreshold(threshold?: number | null): number {
  return typeof threshold === 'number' && threshold > PLATFORM_MIN_COHORT
    ? threshold
    : PLATFORM_MIN_COHORT;
}

/**
 * Suppress a partition whose cells sum to a disclosed total. Zero is a count
 * like any other small count: a "0" cell can identify by absence too.
 */
export function suppressPartition(
  cells: readonly CountCell[],
  threshold?: number | null,
): DisclosedCell[] {
  const min = effectiveThreshold(threshold);
  const out: DisclosedCell[] = cells.map((c) =>
    c.count < min
      ? {
          key: c.key,
          count: null,
          suppressed: true,
          reason: 'BELOW_MIN_COHORT',
        }
      : { key: c.key, count: c.count, suppressed: false, reason: null },
  );
  // Complementary suppression: the withheld cells together must not be
  // derivable as a small number (total minus disclosed cells), so keep
  // withholding the smallest disclosed cell until their sum reaches the floor.
  let withheld = cells.reduce(
    (s, c, i) => (out[i].suppressed ? s + c.count : s),
    0,
  );
  while (out.some((c) => c.suppressed) && withheld < min) {
    const next = out
      .map((cell, index) => ({ cell, index, count: cells[index].count }))
      .filter(({ cell }) => !cell.suppressed)
      .sort(
        (a, b) => a.count - b.count || (a.cell.key < b.cell.key ? -1 : 1),
      )[0];
    if (!next) break;
    out[next.index] = {
      key: next.cell.key,
      count: null,
      suppressed: true,
      reason: 'COMPLEMENTARY',
    };
    withheld += next.count;
  }
  return out;
}

/**
 * Intersecting filters (edge case: geography x industry): the combination is
 * judged by its own size, not by the size of each single filter. A total
 * below the threshold withholds the whole result, including its count.
 */
export function totalDisclosable(
  total: number,
  threshold?: number | null,
): boolean {
  return total >= effectiveThreshold(threshold);
}
