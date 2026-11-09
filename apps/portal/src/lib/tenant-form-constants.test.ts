import { describe, expect, it } from 'vitest';
import { COUNTRIES, TIERS } from './tenant-form-constants';

describe('tenant form constants', () => {
  it('lists each supported country once with a unique ISO code and currency', () => {
    const codes = COUNTRIES.map((c) => c.code);
    const currencies = COUNTRIES.map((c) => c.currency);
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(currencies).size).toBe(currencies.length);
    expect(COUNTRIES.find((c) => c.code === 'GH')).toEqual({ code: 'GH', name: 'Ghana', currency: 'GHS' });
  });

  it('defines tiers with unique values and a non-empty label for each', () => {
    expect(new Set(TIERS.map((t) => t.value)).size).toBe(TIERS.length);
    for (const tier of TIERS) expect(tier.label.trim().length).toBeGreaterThan(0);
  });
});
