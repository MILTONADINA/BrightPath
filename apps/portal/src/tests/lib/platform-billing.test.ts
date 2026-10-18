import { describe, expect, it } from 'vitest';
import {
  formatPlatformPlanPrice,
  PLAN_CATALOG_CURRENCY,
  SUBSCRIPTION_LEDGER_CURRENCY,
} from '@/lib/platform-billing';

describe('platform billing money contract', () => {
  it('formats exact Decimal wire prices only at the bounded presentation boundary', () => {
    expect(formatPlatformPlanPrice('125.50')).toBe('$125.50');
    expect(formatPlatformPlanPrice('1250.00')).toBe('$1,250.00');
  });

  it('fails closed for malformed and unsafe presentation values', () => {
    expect(formatPlatformPlanPrice('1e3')).toBeNull();
    expect(formatPlatformPlanPrice('90071992547409.92')).toBeNull();
    expect(formatPlatformPlanPrice(null)).toBeNull();
  });

  it('keeps the two canonical platform ledgers denominated explicitly', () => {
    expect(PLAN_CATALOG_CURRENCY).toBe('USD');
    expect(SUBSCRIPTION_LEDGER_CURRENCY).toBe('USD');
  });
});
