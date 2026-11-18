import { describe, it, expect } from 'vitest';
import { bookSchema } from '@/components/library/bookSchema';

/**
 * INV-MONEY-002 — `bookSchema.price` feeds `CreateBookDto.purchase_price`, a
 * `@db.Decimal(10,2)` column guarded by `@IsExactMoney`. That validator REJECTS
 * a JSON number outright, so the schema must hand the mapper the user's typed
 * digits as an exact decimal string rather than `parseFloat`-ing them.
 */
describe('bookSchema price wire contract', () => {
  const base = {
    title: 'Algorithms',
    author: 'CLRS',
    category: 'Textbook',
  };

  it('keeps a typed price as an exact decimal string (never a number)', () => {
    const parsed = bookSchema.parse({ ...base, price: '49.99' });
    expect(parsed.price).toBe('49.99');
    expect(typeof parsed.price).toBe('string');
  });

  it('normalises typed text without routing it through a float', () => {
    expect(bookSchema.parse({ ...base, price: '0049.5' }).price).toBe('49.50');
    expect(bookSchema.parse({ ...base, price: '1200' }).price).toBe('1200.00');
  });

  it('strips a blank price to undefined so the key is omitted', () => {
    expect(bookSchema.parse({ ...base, price: '' }).price).toBeUndefined();
  });

  it('rejects a price that cannot be stored exactly at 2dp', () => {
    expect(() => bookSchema.parse({ ...base, price: '10.005' })).toThrow();
    expect(() => bookSchema.parse({ ...base, price: '-5' })).toThrow();
    expect(() => bookSchema.parse({ ...base, price: 'free' })).toThrow();
  });

  it('still parses the non-money fields it owns', () => {
    const parsed = bookSchema.parse({ ...base, publication_year: '2009', price: '1.00' });
    // FR-008: the schema owns no copy quantity.
    expect(parsed).not.toHaveProperty('total_copies');
    expect(parsed.publication_year).toBe(2009);
  });
});
