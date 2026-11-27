import { describe, expect, it } from 'vitest';
import {
  compareStoreQuantities,
  exactStoreQuantityUnits,
  formatStoreQuantityUnits,
  isExactStoreQuantity,
  suggestedStoreReorderQuantity,
} from './store-quantity';

describe('exactStoreQuantityUnits', () => {
  it('converts DECIMAL(10,2) strings into exact integer hundredths', () => {
    expect(exactStoreQuantityUnits('12.5')).toBe(1250n);
    expect(exactStoreQuantityUnits('-0.05')).toBe(-5n);
    expect(exactStoreQuantityUnits('7')).toBe(700n);
  });

  it('rejects numbers and strings with more than two decimal places', () => {
    expect(exactStoreQuantityUnits(12.5)).toBeNull();
    expect(exactStoreQuantityUnits('1.234')).toBeNull();
    expect(isExactStoreQuantity('1.234')).toBe(false);
    expect(isExactStoreQuantity('1.2')).toBe(true);
  });
});

describe('compareStoreQuantities', () => {
  it('compares exactly, treating 1.10 and 1.1 as equal and returning null for invalid input', () => {
    expect(compareStoreQuantities('1.10', '1.1')).toBe(0);
    expect(compareStoreQuantities('2.00', '10.00')).toBe(-1);
    expect(compareStoreQuantities('10.00', '2.00')).toBe(1);
    expect(compareStoreQuantities('abc', '2.00')).toBeNull();
  });
});

describe('formatStoreQuantityUnits', () => {
  it('renders units back as a two-decimal string, including negatives', () => {
    expect(formatStoreQuantityUnits(1250n)).toBe('12.50');
    expect(formatStoreQuantityUnits(-5n)).toBe('-0.05');
  });
});

describe('suggestedStoreReorderQuantity', () => {
  it('suggests the larger of the top-up-to-minimum and fill-to-maximum quantities', () => {
    expect(suggestedStoreReorderQuantity('2.00', '10.00', '20.00')).toBe('18.00');
    expect(suggestedStoreReorderQuantity('15.00', '15.00', '20.00')).toBe('5.00');
  });

  it('returns null when the row is not reorderable (above minimum or unreadable)', () => {
    expect(suggestedStoreReorderQuantity('12.00', '10.00', '20.00')).toBeNull();
    expect(suggestedStoreReorderQuantity('x', '10.00', '20.00')).toBeNull();
  });
});
