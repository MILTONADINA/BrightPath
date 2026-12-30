import { Prisma } from '@prisma/client';
import {
  DEFAULT_TAX_CONFIG,
  normalizeTaxConfig,
} from '../../organization/organization-tax-config.helper';
import { buildPlanInvoiceData } from '../../owner/owner-invoice.helper';
import {
  finding,
  readScanned,
  scannableLines,
  scannableText,
  walkSourceFiles,
} from './invariant-source-scan.spec-helper';

/**
 * INV-MONEY-005 — a statutory rate MUST come from the payer's configuration.
 *
 * R121: subscription invoices applied a hardcoded 16% Kenyan VAT to every
 * tenant that had never configured tax, on a platform serving 54 countries. A
 * default rate does not merely compute a wrong total; it stamps a tax line the
 * payer never configured and may not owe. Absence MUST resolve to disabled /
 * rate 0, never to a jurisdiction-specific default.
 *
 * Two halves, both falsifiable:
 *  - behaviour: an absent or unreadable configuration produces zero tax and a
 *    total equal to the listed price, while a STORED rate is still honoured;
 *  - source: no module may carry a positive statutory rate as a default, so a
 *    re-introduced "16%" cannot hide inside a fallback literal.
 */

const STATUTORY_TERM = '(?<![A-Za-z])(?:tax|vat|gst|levy)';
const POSITIVE_RATE_DEFAULT = new RegExp(
  `${STATUTORY_TERM}[A-Za-z_]*\\s*(?:rate)?\\s*[:=]\\s*(?:0?\\.\\d+|[1-9]\\d*)`,
  'i',
);
const SILENT_ENABLE = /DEFAULT_TAX_CONFIG[\s\S]{0,400}?\benabled\s*:\s*true\b/;

export interface RateFinding {
  line: number;
  detail: string;
}

/** Positive statutory-rate defaults in one source text (fixtures included). */
export function statutoryRateDefaults(text: string): RateFinding[] {
  const scannable = scannableText(text);
  const found: RateFinding[] = [];
  scannableLines(text).forEach(({ code, raw }, index) => {
    if (raw.includes('justified:')) return;
    if (POSITIVE_RATE_DEFAULT.test(code)) {
      found.push({ line: index + 1, detail: raw.trim() });
    }
  });
  const enable = SILENT_ENABLE.exec(scannable);
  if (enable) {
    const offset = enable.index;
    found.push({
      line: scannable.slice(0, offset).split('\n').length,
      detail: enable[0].replace(/\s+/g, ' ').slice(0, 120),
    });
  }
  return found;
}

const planInstance = {
  id: '00000000-0000-0000-0000-000000000001',
  billing_cycle: 'monthly',
  plan_definitions: {
    monthly_price: new Prisma.Decimal('1000.00'),
    yearly_price: new Prisma.Decimal('10000.00'),
  },
};

function invoiceFor(taxConfig: ReturnType<typeof normalizeTaxConfig>) {
  return buildPlanInvoiceData({
    tenantId: '00000000-0000-0000-0000-000000000002',
    instance: planInstance,
    periodStart: new Date('2026-11-01T00:00:00.000Z'),
    periodEnd: new Date('2026-12-01T00:00:00.000Z'),
    taxConfig,
  });
}

describe('INV-MONEY-005 a statutory rate comes from the payer configuration', () => {
  it('INV-MONEY-005: an absent configuration resolves to disabled, zero rate', () => {
    expect(normalizeTaxConfig(undefined)).toEqual(DEFAULT_TAX_CONFIG);
    expect(normalizeTaxConfig(null)).toEqual(DEFAULT_TAX_CONFIG);
    expect(normalizeTaxConfig({})).toEqual(DEFAULT_TAX_CONFIG);
    expect(DEFAULT_TAX_CONFIG).toMatchObject({ enabled: false, rate: 0 });
  });

  it('INV-MONEY-005: an unreadable rate is zero tax rather than a jurisdiction default', () => {
    const normalized = normalizeTaxConfig({ enabled: true, rate: '16' });
    expect(normalized.enabled).toBe(true);
    expect(normalized.rate).toBe(0);
    expect(invoiceFor(normalized).tax_amount?.toString()).toBe('0');
  });

  it('INV-MONEY-005: an unconfigured payer is invoiced the listed price with no tax line', () => {
    const data = invoiceFor(normalizeTaxConfig(undefined));
    expect(data.tax_amount?.toString()).toBe('0');
    expect(data.amount?.toString()).toBe('1000');
    expect(data.total_amount?.toString()).toBe('1000');
    expect(data.line_items).toHaveLength(1);
  });

  it('INV-MONEY-005: a STORED rate is still applied, so the guard does not disable configured tax', () => {
    const data = invoiceFor(
      normalizeTaxConfig({ enabled: true, type: 'vat', rate: 16 }),
    );
    expect(data.tax_amount?.toString()).toBe('160');
    expect(data.total_amount?.toString()).toBe('1160');
  });

  it('INV-MONEY-005: the scanner recognises a hardcoded statutory default (mutation fixture)', () => {
    expect(
      statutoryRateDefaults(
        'const DEFAULT_TAX_CONFIG = { enabled: true, type: "vat", rate: 16 };',
      ),
    ).not.toHaveLength(0);
    expect(statutoryRateDefaults('const taxRate = 0.16;')).not.toHaveLength(0);
    expect(
      statutoryRateDefaults(
        'const DEFAULT_TAX_CONFIG = { enabled: false, type: "vat", rate: 0 };',
      ),
    ).toEqual([]);
    expect(statutoryRateDefaults('const rateOfInterest = 5;')).toEqual([]);
  });

  it('INV-MONEY-005: no backend module carries a positive statutory default rate', () => {
    const violations: string[] = [];
    for (const path of walkSourceFiles('backend/src')) {
      const text = readScanned(path);
      for (const hit of statutoryRateDefaults(text)) {
        violations.push(
          finding(path, hit.line, `statutory default: ${hit.detail}`),
        );
      }
    }
    expect(violations).toEqual([]);
  });
});
