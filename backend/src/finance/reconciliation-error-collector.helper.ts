import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/** Retain auto-match failures without allowing the response array to grow forever. */
export function appendReconciliationError(
  errors: string[],
  message: string,
): void {
  // INV-TRUTH-006 / INV-VERIFY-013: payment pages are streamed, but the old
  // error response accumulated one string per failed tenant payment without a cap.
  assertMaterializationWithinLimit(
    errors.length,
    1,
    'reconciliation error response',
  );
  errors.push(message);
}
