import type { ClassComparison } from "@/types/analytics";

/**
 * Narrow the comparison list to the classes the user ticked.
 *
 * The predicate this replaces was:
 *
 *   classComparison.filter((cls) =>
 *     selectedItems.length === 0 || items.some(item => item.name === cls.class))
 *
 * — two independent faults. It tested membership in `items`, the UNFILTERED
 * list of every available option, so the user's picks were never consulted;
 * and it compared against `cls.class`, a field GET /analytics/class-comparisons
 * does not emit. Both sides were therefore undefined for every row, the filter
 * returned EMPTY, and the card fell through to "No data available for
 * comparison" while its badge still read "N selected" and its button still
 * said "Apply Filters".
 *
 * With nothing selected the card shows the top 5 (the endpoint returns the list
 * sorted by averageScore descending); with a selection it shows up to 10 of the
 * chosen classes.
 */
export const UNFILTERED_LIMIT = 5;
export const FILTERED_LIMIT = 10;

export function filterComparisons(
  rows: ClassComparison[] | null | undefined,
  selectedIds: string[],
): ClassComparison[] {
  if (!rows) return [];
  if (selectedIds.length === 0) return rows.slice(0, UNFILTERED_LIMIT);
  return rows
    .filter((row) => selectedIds.includes(row.classId))
    .slice(0, FILTERED_LIMIT);
}
