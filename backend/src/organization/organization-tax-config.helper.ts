export interface TaxConfig {
  enabled: boolean;
  type: 'vat' | 'sales' | 'gst' | 'custom';
  rate: number;
  includedInPrice: boolean;
  taxNumber: string;
  displayOnInvoice: boolean;
}

export const DEFAULT_TAX_CONFIG: TaxConfig = {
  // INV-MONEY-005: absence is not consent to a statutory charge. The former
  // enabled/16 fallback stamped Kenyan VAT onto invoices for unconfigured
  // payers across 54 countries; only a stored configuration may enable tax.
  enabled: false,
  type: 'vat',
  rate: 0,
  includedInPrice: false,
  taxNumber: '',
  displayOnInvoice: true,
};

export function normalizeTaxConfig(raw: unknown): TaxConfig {
  const value = (raw as Partial<TaxConfig> | null) ?? {};
  const validRate =
    typeof value.rate === 'number' &&
    Number.isFinite(value.rate) &&
    value.rate >= 0 &&
    value.rate <= 100;
  return {
    enabled:
      typeof value.enabled === 'boolean'
        ? value.enabled
        : DEFAULT_TAX_CONFIG.enabled,
    type:
      value.type === 'sales' ||
      value.type === 'gst' ||
      value.type === 'custom' ||
      value.type === 'vat'
        ? value.type
        : DEFAULT_TAX_CONFIG.type,
    rate: validRate ? value.rate! : DEFAULT_TAX_CONFIG.rate,
    includedInPrice:
      typeof value.includedInPrice === 'boolean'
        ? value.includedInPrice
        : DEFAULT_TAX_CONFIG.includedInPrice,
    taxNumber:
      typeof value.taxNumber === 'string'
        ? value.taxNumber
        : DEFAULT_TAX_CONFIG.taxNumber,
    displayOnInvoice:
      typeof value.displayOnInvoice === 'boolean'
        ? value.displayOnInvoice
        : DEFAULT_TAX_CONFIG.displayOnInvoice,
  };
}
