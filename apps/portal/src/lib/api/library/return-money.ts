import { normalizeExactMoney } from '../../exact-money';

function canonicalMoney(value: unknown): value is string {
  return typeof value === 'string' && normalizeExactMoney(value) === value;
}

/** Validate exact fine money on the library return response boundary. */
export function decodeLibraryReturnMoney<T>(value: unknown): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid library return response');
  }
  const row = value as Record<string, unknown>;
  if (!canonicalMoney(row.fineAmount)) {
    throw new Error('Invalid library return fine amount');
  }
  if (
    row.fine_amount !== undefined &&
    row.fine_amount !== null &&
    !canonicalMoney(row.fine_amount)
  ) {
    throw new Error('Invalid library borrowing fine amount');
  }
  return row as T;
}
