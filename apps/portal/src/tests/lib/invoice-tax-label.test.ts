/**
 * INV-MONEY-005 — a statutory rate MUST come from the payer's configuration.
 *
 * The invoice detail dialog printed a fixed "Tax (16% VAT)" caption beside
 * whatever `tax_amount` the backend had computed from the tenant's OWN stored
 * `taxConfig`. A Nigerian tenant billed 7.5% VAT, a GST tenant, and a
 * sales-tax tenant all read a Kenyan VAT assertion they never configured — an
 * invoice line asserting a tax the payer may not owe.
 */
import { describe, expect, it } from 'vitest';
import {
  invoiceTaxLabel,
  readInvoiceTaxSnapshot,
  NEUTRAL_TAX_LABEL,
} from '@/lib/invoice-tax-label';

describe('invoiceTaxLabel', () => {
  it('never asserts a rate or a jurisdiction the invoice does not carry', () => {
    // Today the portal's invoice payload projects no line_items/tax_snapshot at
    // all. The honest answer is the amount's neutral caption, not a guess.
    expect(invoiceTaxLabel({})).toBe('Tax');
    expect(invoiceTaxLabel(null)).toBe('Tax');
    expect(invoiceTaxLabel(undefined)).toBe('Tax');
    expect(invoiceTaxLabel({})).not.toMatch(/16/);
    expect(invoiceTaxLabel({})).not.toMatch(/VAT/i);
    expect(NEUTRAL_TAX_LABEL).toBe('Tax');
  });

  it('uses the payer’s own type and rate when the invoice carries a snapshot', () => {
    expect(
      invoiceTaxLabel({ tax_snapshot: { enabled: true, type: 'vat', rate: 7.5 } }),
    ).toBe('Tax (VAT 7.5%)');
    expect(
      invoiceTaxLabel({ tax_snapshot: { enabled: true, type: 'gst', rate: 18 } }),
    ).toBe('Tax (GST 18%)');
    expect(
      invoiceTaxLabel({ tax_snapshot: { enabled: true, type: 'sales', rate: 8.25 } }),
    ).toBe('Tax (SALES 8.25%)');
  });

  it('reads a snapshot stamped on a line item, as runGenerateInvoice writes it', () => {
    const invoice = {
      line_items: [
        { description: 'Subscription charge', tax_snapshot: { type: 'vat', rate: 7.5 } },
        { description: 'VAT (7.5%)', amount: '75.00' },
      ],
    };

    expect(readInvoiceTaxSnapshot(invoice)).toMatchObject({ type: 'vat', rate: 7.5 });
    expect(invoiceTaxLabel(invoice)).toBe('Tax (VAT 7.5%)');
  });

  it('accepts a @db.Decimal rate that arrived as a string', () => {
    expect(invoiceTaxLabel({ tax_snapshot: { type: 'vat', rate: '7.50' } })).toBe(
      'Tax (VAT 7.5%)',
    );
    expect(
      invoiceTaxLabel({ tax_snapshot: { type: 'levy', rate: '7.500000000000000001' } }),
    ).toBe('Tax (LEVY 7.500000000000000001%)');
  });

  it('degrades to the neutral caption rather than half-inventing one', () => {
    expect(invoiceTaxLabel({ tax_snapshot: {} })).toBe('Tax');
    expect(invoiceTaxLabel({ tax_snapshot: { rate: 'not-a-number' } })).toBe('Tax');
    expect(invoiceTaxLabel({ tax_snapshot: { rate: '1e2' } })).toBe('Tax');
    expect(invoiceTaxLabel({ tax_snapshot: { rate: Number.NaN } })).toBe('Tax');
    expect(invoiceTaxLabel({ tax_snapshot: { type: 'vat' } })).toBe('Tax (VAT)');
    expect(invoiceTaxLabel({ tax_snapshot: { rate: 12 } })).toBe('Tax (12%)');
  });
});
