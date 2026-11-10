import { PayloadTooLargeException } from '@nestjs/common';

/**
 * Bounded read for a findMany that must return a complete set. Ask the
 * database for `boundedTake(bound)` rows, then pass them through
 * `assertWithinReadBound`: one row past the bound proves the set is larger than
 * the bound, so the read is refused instead of silently truncated.
 */
export function boundedTake(bound: number): number {
  return bound + 1;
}

export function assertWithinReadBound<T>(
  rows: readonly T[],
  bound: number,
  context: string,
): readonly T[] {
  if (rows.length > bound) {
    throw new PayloadTooLargeException(
      `${context} exceeded the ${bound}-row read bound; narrow the request`,
    );
  }
  return rows;
}
