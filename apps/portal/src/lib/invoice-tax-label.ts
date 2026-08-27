/**
 * Invoice tax captions (INV-MONEY-005).
 *
 * A tax, levy or statutory rate shown against a money amount must be resolved
 * from the PAYER's stored configuration. `runGenerateInvoice`
 * (backend/src/owner/owner-invoice.helper.ts) stamps that configuration onto
 * each invoice as a `tax_snapshot` and renders the caption from it —
 * `${type.toUpperCase()} (${rate}%)`. The portal used to print a fixed
 * "Tax (16% VAT)" beside whatever `tax_amount` the backend computed, so a
 * Nigerian tenant billed 7.5% VAT, or a GST tenant, read a Kenyan VAT
 * assertion they never configured.
 *
 * Where the snapshot is present the caption is rebuilt from it. Where it is
 * NOT present — today the portal's invoice payloads do not project
 * `line_items`/`tax_snapshot` at all — the caption falls back to the neutral
 * word "Tax". That states only what is known (an amount of tax was charged)
 * and asserts no rate and no jurisdiction. Substituting a plausible default
 * here is the defect, not the fix.
 */

export interface InvoiceTaxSnapshot {
  enabled?: boolean;
  type?: string | null;
  rate?: number | string | null;
  included_in_price?: boolean;
  tax_number?: string | null;
  display_on_invoice?: boolean;
}

export interface TaxCaptionSource {
  tax_snapshot?: InvoiceTaxSnapshot | null;
  line_items?: unknown;
}

/** The neutral caption used whenever the payer's tax configuration is unknown. */
export const NEUTRAL_TAX_LABEL = 'Tax';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The tax snapshot stamped on the invoice, or null when none was carried. */
export function readInvoiceTaxSnapshot(
  invoice: TaxCaptionSource | null | undefined,
): InvoiceTaxSnapshot | null {
  if (!invoice) return null;
  if (isRecord(invoice.tax_snapshot)) {
    return invoice.tax_snapshot as InvoiceTaxSnapshot;
  }
  if (Array.isArray(invoice.line_items)) {
    for (const item of invoice.line_items) {
      if (isRecord(item) && isRecord(item.tax_snapshot)) {
        return item.tax_snapshot as InvoiceTaxSnapshot;
      }
    }
  }
  return null;
}

function normaliseRate(rate: number | string | null | undefined): string | null {
  if (rate === null || rate === undefined || rate === '') return null;
  // @db.Decimal serialises to a string. Keep that dimensionless rate exact at
  // its final label boundary instead of routing it through an IEEE float.
  const raw = typeof rate === 'number'
    ? Number.isFinite(rate) ? String(rate) : null
    : rate.trim();
  if (raw === null) return null;
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(raw);
  if (!match) return null;
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  return fraction ? `${match[1]}.${fraction}` : match[1] ?? null;
}

/**
 * The caption for an invoice's tax line. Never a jurisdiction-specific literal:
 * with no stamped configuration the answer is the neutral "Tax".
 */
export function invoiceTaxLabel(
  invoice: TaxCaptionSource | null | undefined,
): string {
  const snapshot = readInvoiceTaxSnapshot(invoice);
  if (!snapshot) return NEUTRAL_TAX_LABEL;

  const type =
    typeof snapshot.type === 'string' && snapshot.type.trim()
      ? snapshot.type.trim().toUpperCase()
      : null;
  const rate = normaliseRate(snapshot.rate);

  if (type && rate !== null) return `${NEUTRAL_TAX_LABEL} (${type} ${rate}%)`;
  if (type) return `${NEUTRAL_TAX_LABEL} (${type})`;
  if (rate !== null) return `${NEUTRAL_TAX_LABEL} (${rate}%)`;
  return NEUTRAL_TAX_LABEL;
}
