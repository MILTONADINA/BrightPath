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
 * `@db.Decimal` serialises as a STRING over JSON. The mapper preserves that
 * exact transport representation; arithmetic consumers must first parse it to
 * integer minor units (INV-MONEY-002), never an IEEE float.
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
  subtotal?: string | null;
  discount_amount?: string | null;
  amount_paid?: string | null;
  total_amount?: string | null;
  balance?: string | null;
  invoiceItems?: RawInvoiceItemAmounts[] | null;
}

export interface RawInvoiceItemAmounts {
  id: string;
  tenant_id: string;
  invoice_id: string;
  fee_structure_id?: string | null;
  description: string;
  quantity: number;
  unit_price?: string | null;
  amount?: string | null;
  created_at: string;
  updated_at: string | null;
}

/** The normalised money fields the portal's `Invoice` shape expects. */
export interface MappedInvoiceAmounts {
  subtotal: string;
  discount_amount: string;
  total_amount: string;
  paid_amount: string;
  balance: string | null;
  invoiceItems?: MappedInvoiceItemAmounts[] | null;
}

export type MappedInvoiceItemAmounts = Omit<
  RawInvoiceItemAmounts,
  'unit_price' | 'amount'
> & {
  unit_price: string;
  amount: string | null;
};

function exactDecimalString(
  value: string | null | undefined,
  fallback: string | null,
): string | null {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) ? text : fallback;
}

function mapInvoiceItem(item: RawInvoiceItemAmounts): MappedInvoiceItemAmounts {
  const { unit_price, amount, ...rest } = item;
  return {
    ...rest,
    unit_price: exactDecimalString(unit_price, '0') ?? '0',
    amount: exactDecimalString(amount, null),
  };
}

/** Rename `amount_paid` and preserve every Decimal as an exact string. */
export function mapInvoiceRow<T extends RawInvoiceAmounts>(
  row: T,
): Omit<
  T,
  | 'subtotal'
  | 'discount_amount'
  | 'amount_paid'
  | 'total_amount'
  | 'balance'
  | 'invoiceItems'
> & MappedInvoiceAmounts {
  const {
    subtotal,
    discount_amount,
    amount_paid,
    total_amount,
    balance,
    invoiceItems,
    ...rest
  } = row;
  const mappedItems: MappedInvoiceItemAmounts[] | null | undefined =
    invoiceItems === null
      ? null
      : invoiceItems === undefined
        ? undefined
        : invoiceItems.map((item) => mapInvoiceItem(item));
  return {
    ...rest,
    subtotal: exactDecimalString(subtotal, '0') ?? '0',
    discount_amount: exactDecimalString(discount_amount, '0') ?? '0',
    total_amount: exactDecimalString(total_amount, '0') ?? '0',
    paid_amount: exactDecimalString(amount_paid, '0') ?? '0',
    balance: exactDecimalString(balance, null),
    invoiceItems: mappedItems,
  };
}

/**
 * Convert a list of raw rows. Tolerates a non-array body (an error envelope, a
 * 204, a proxy's HTML page) by returning [] rather than throwing inside a
 * react-query fetcher, which is what the call sites already assume.
 */
export function mapInvoiceRows<T extends RawInvoiceAmounts>(
  rows: T[],
): Array<
  Omit<
    T,
    | 'subtotal'
    | 'discount_amount'
    | 'amount_paid'
    | 'total_amount'
    | 'balance'
    | 'invoiceItems'
  > &
    MappedInvoiceAmounts
> {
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
export type RawInvoiceWireRow = Omit<
  Invoice,
  | 'subtotal'
  | 'discount_amount'
  | 'amount_paid'
  | 'total_amount'
  | 'balance'
> &
  RawInvoiceAmounts & {
    organization_id: string | null;
    issued_date: string | null;
    deleted_at: string | null;
    notes: string | null;
    students?: {
      id?: string;
      first_name?: string;
      last_name?: string;
      admission_number?: string;
    } | null;
    terms?: { id: string; name: string } | null;
    academic_years?: { id: string; name: string } | null;
    invoiceItems?: Array<
      Omit<InvoiceItem, 'unit_price' | 'amount'> & {
        unit_price?: string | null;
        amount?: string | null;
        updated_at: string | null;
      }
    >;
  };

/** Exact, relation-preserving invoice shape exposed to portal consumers. */
export type MappedInvoiceWireRow = Omit<
  RawInvoiceWireRow,
  | 'subtotal'
  | 'discount_amount'
  | 'amount_paid'
  | 'total_amount'
  | 'balance'
  | 'invoiceItems'
> & MappedInvoiceAmounts;
