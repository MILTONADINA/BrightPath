/**
 * A write payload that deliberately omits required columns, to prove the
 * service (not the type system) decides what an incomplete request does.
 * Widening a Partial<T> to T is a plain assertion, never `any`.
 */
export const incompleteInput = <T extends object>(value: Partial<T>): T =>
  value as T;
