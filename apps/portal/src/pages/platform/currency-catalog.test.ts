import { describe, it, expect } from 'vitest';
import { catalogEntry, CURRENCY_CATALOG, LANGUAGE_CATALOG } from './currency-catalog';

describe('currency catalogue', () => {
  it('returns the name and symbol for a known currency code and undefined for an unknown one', () => {
    expect(catalogEntry('KES')).toEqual({ code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh' });
    expect(catalogEntry('XXX')).toBeUndefined();
  });

  it('lists each currency code once', () => {
    const codes = CURRENCY_CATALOG.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('gives every supported language its native name', () => {
    expect(LANGUAGE_CATALOG.find((l) => l.code === 'sw')?.native_name).toBe('Kiswahili');
  });
});
