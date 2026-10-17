import { PayloadTooLargeException } from '@nestjs/common';

const MATERIALIZATION_MAX_ROWS = 200_000;

/**
 * R121-20 / INV-TRUTH-006 / INV-VERIFY-013: parent-page length alone does not
 * bound an eager relation graph. The class-wide sweep therefore charges every
 * included child row too, rather than fixing only attendance-trends.
 */
export function materializedPageWeight<T>(
  rows: readonly T[],
  nestedRowWeight: (row: T) => number = () => 0,
): number {
  return rows.reduce((total, row) => total + 1 + nestedRowWeight(row), 0);
}

/**
 * R121-20 / INV-TRUTH-006 / INV-VERIFY-013: exhaustive completeness reads must
 * fail closed at a fixed, non-caller-widenable ceiling before another page
 * enters memory; bounded database pages do not bound their accumulated result.
 */
export function assertMaterializationWithinLimit(
  materializedRows: number,
  incomingRows: number,
  context: string,
): void {
  if (
    !Number.isSafeInteger(materializedRows) ||
    !Number.isSafeInteger(incomingRows) ||
    materializedRows < 0 ||
    incomingRows < 0 ||
    materializedRows > MATERIALIZATION_MAX_ROWS - incomingRows
  ) {
    throw new PayloadTooLargeException(
      `${context} exceeded the 200,000-row materialisation ceiling; narrow the request`,
    );
  }
}
