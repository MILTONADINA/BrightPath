import type { Invoice, InvoiceItem } from './types';

/**
 * Normalises a raw backend invoice row onto the portal's `Invoice` shape.
 *
 * The database column is `amount_paid` (schema.prisma model invoices:
 * `amount_paid Decimal? @default(0) @db.Decimal(15, 2)`), and several finance
 * endpoints return Prisma rows verbatim with no projection. The portal's
 * `Invoice` type calls the field `paid_amount`. Four readers already convert at
 * the boundary (bursar.ts, students/pages.ts, parent/fees.ts,
 * student-portal/core.ts) — three did NOT, and every unmapped one produced the
 * same money-visible failure, because `paid_amount` is simply `undefined` and
 * every consumer writes `?? 0`:
 *
 *   - MTNMobileMoneyPayments charged `total_amount - (paid_amount ?? 0)`, i.e.
 *     the FULL invoice. A parent who had already paid 80% of a 50,000 KES bill
 *     was asked for 50,000 again, and fully-paid invoices never dropped out of
 *     the payable list.
 *   - The student Account Statement export printed "KES 0" in the Paid column
 *     on every line and an Outstanding equal to the full total.
 *   - The Fees > Student Lookup table showed Paid 0 and a red non-zero Balance
 *     on settled invoices.
 *
 * TypeScript could not catch any of it: the interface described a payload the
 * backend never sends, so the compiler checked the portal against a fiction.
 *
 * `@db.Decimal` also serialises as a STRING over JSON, which is why both
 * amounts go through Number() rather than being trusted as numbers.
 *
 * NOTE on the generic: the first version of this file typed the row with an
 * `[key: string]: unknown` index signature "to be permissive". That erased the
 * type of every OTHER column — InvoicesTable then saw `invoice.students` as
 * `{}` and `invoice_number` as `unknown`, adding 20 type errors that the portal
 * typecheck ratchet caught. The generic below preserves the caller's row type
 * and changes only the two money fields, which is the whole job.
 */

/** The money fields as they arrive on the wire, before normalisation. */
export interface RawInvoiceAmounts {
  amount_paid?: number | string | null;
  total_amount?: number | string | null;
}

/** The normalised money fields the portal's `Invoice` shape expects. */
export interface MappedInvoiceAmounts {
  total_amount: number;
  paid_amount: number;
}

/** Convert one raw row: `amount_paid` -> `paid_amount`, Decimals -> numbers. */
export function mapInvoiceRow<T extends RawInvoiceAmounts>(
  row: T,
): Omit<T, 'amount_paid' | 'total_amount'> & MappedInvoiceAmounts {
  const { amount_paid, total_amount, ...rest } = row;
  return {
    ...rest,
    total_amount: Number(total_amount ?? 0),
    paid_amount: Number(amount_paid ?? 0),
  };
}

/**
 * Convert a list of raw rows. Tolerates a non-array body (an error envelope, a
 * 204, a proxy's HTML page) by returning [] rather than throwing inside a
 * react-query fetcher, which is what the call sites already assume.
 */
export function mapInvoiceRows<T extends RawInvoiceAmounts>(
  rows: T[],
): Array<Omit<T, 'amount_paid' | 'total_amount'> & MappedInvoiceAmounts> {
  // Typed `T[]`, NOT `T[] | unknown`: that union collapses to `unknown`, so
  // inference fell back to the CONSTRAINT and every non-money column widened
  // away again (InvoicesTable lost `students`, `status`, `invoice_number`).
  // The runtime guard stays for a non-array body — an error envelope, a 204, a
  // proxy's HTML page — which the react-query call sites already assume cannot
  // throw here.
  return Array.isArray(rows) ? rows.map(mapInvoiceRow) : [];
}

/**
 * An invoice exactly as these endpoints put it on the wire: every `Invoice`
 * field except the two money ones, which arrive as `amount_paid` / Decimal
 * strings, plus the relations Prisma includes. Declaring it means the mapper's
 * generic keeps the real column types instead of widening them to `unknown`.
 */
export type RawInvoiceWireRow = Omit<Invoice, 'paid_amount' | 'total_amount'> &
  RawInvoiceAmounts & {
    students?: {
      id?: string;
      first_name?: string;
      last_name?: string;
      admission_number?: string;
    } | null;
    terms?: { name: string } | null;
    academic_years?: { name: string } | null;
    invoiceItems?: InvoiceItem[];
  };
