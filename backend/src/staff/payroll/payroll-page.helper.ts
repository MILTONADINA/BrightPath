import { payrollCursorInvalid } from './payroll-errors';

/** Target list contract: keyset pages, default 25, at most 100 (API conventions). */
export const PAYROLL_PAGE_DEFAULT = 25;
export const PAYROLL_PAGE_MAX = 100;

/** The opaque cursor is the base64url of the last row's sequence number. */
export function encodePayrollCursor(seq: bigint): string {
  return Buffer.from(seq.toString(), 'utf8').toString('base64url');
}

export function decodePayrollCursor(cursor: string | undefined): bigint | null {
  if (cursor === undefined || cursor === '') return null;
  const text = Buffer.from(cursor, 'base64url').toString('utf8');
  if (!/^[1-9]\d{0,18}$/.test(text)) throw payrollCursorInvalid();
  return BigInt(text);
}

export function payrollPageLimit(limit: number | undefined): number {
  if (limit === undefined) return PAYROLL_PAGE_DEFAULT;
  return Math.min(Math.max(Math.trunc(limit), 1), PAYROLL_PAGE_MAX);
}

/** The internal keyset column never leaves the API. */
export function omitSeq<T extends { seq: bigint }>(row: T): Omit<T, 'seq'> {
  const out: Partial<T> = { ...row };
  delete out.seq;
  return out as Omit<T, 'seq'>;
}

/** Fetch one more row than the page to learn whether a next page exists. */
export function pageOf<T extends { seq: bigint }>(
  rows: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return {
    items,
    nextCursor:
      rows.length > limit && last ? encodePayrollCursor(last.seq) : null,
  };
}
