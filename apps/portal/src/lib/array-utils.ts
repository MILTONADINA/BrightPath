/**
 * Efficient array counting utilities
 * Replaces `.filter(predicate).length` pattern with single-pass operations
 */

/**
 * Count items matching a predicate in a single pass
 * More efficient than .filter().length for large arrays
 */
export function countWhere<T>(arr: T[], predicate: (item: T) => boolean): number {
  return arr.reduce((count, item) => count + (predicate(item) ? 1 : 0), 0);
}

/**
 * Count items by multiple predicates in a single pass
 * @example
 * const {paid, pending} = countByPredicates(invoices, {
 *   paid: inv => inv.status === 'paid',
 *   pending: inv => inv.status === 'pending'
 * });
 */
export function countByPredicates<T, K extends string>(
  arr: T[], 
  predicates: Record<K, (item: T) => boolean>
): Record<K, number> {
  const counts = Object.keys(predicates).reduce((acc, key) => {
    acc[key as K] = 0;
    return acc;
  }, {} as Record<K, number>);

  arr.forEach(item => {
    Object.entries(predicates).forEach(([key, predicate]) => {
      if ((predicate as (item: T) => boolean)(item)) {
        counts[key as K]++;
      }
    });
  });

  return counts;
}

/**
 * Group items by a key function efficiently
 */
export function groupBy<T, K extends string | number>(
  arr: T[],
  keyFn: (item: T) => K
): Record<K, T[]> {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(item);
    return acc;
  }, {} as Record<K, T[]>);
}
