import { describe, it, expect } from 'vitest';
import {
  invoiceAmount,
  invoiceAmountOrNull,
  invoiceOutstanding,
  invoiceOutstandingOrNull,
  invoicePaid,
  monthLabel,
  safeDate,
} from './billing-invoice-fields';

describe('subscription invoice money readers', () => {
  it('takes the face amount from the subscription amount field and returns null when absent', () => {
    expect(invoiceAmount({ status: 'pending', amount: '500.00' })).toBe('500.00');
    expect(invoiceAmountOrNull({ status: 'pending' })).toBeNull();
    expect(invoiceAmount({ status: 'pending' })).toBe('0.00');
  });

  it('computes outstanding as face amount minus collected, never negative', () => {
    expect(invoiceOutstanding({ status: 'partial', amount: '500.00', paid_amount: '120.00' })).toBe('380.00');
    expect(invoiceOutstanding({ status: 'partial', amount: '100.00', paid_amount: '150.00' })).toBe('0.00');
  });

  it('counts a paid invoice as fully collected and reports unknown outstanding as null', () => {
    expect(invoicePaid({ status: 'paid', amount: '300.00' })).toBe('300.00');
    expect(invoiceOutstanding({ status: 'paid', amount: '300.00' })).toBe('0.00');
    expect(invoiceOutstandingOrNull({ status: 'pending' })).toBeNull();
  });
});

describe('date readers for billing cards', () => {
  it('labels a valid timestamp as a month and marks a missing or invalid one as Unknown', () => {
    expect(monthLabel('2026-03-15T00:00:00Z')).toMatch(/Mar 2026/);
    expect(monthLabel('not-a-date')).toBe('Unknown');
    expect(monthLabel(undefined)).toBe('Unknown');
  });

  it('passes a valid date through the formatter and shows a dash for an invalid one', () => {
    const format = (d: Date) => d.getUTCFullYear().toString();
    expect(safeDate('2026-07-01T00:00:00Z', format)).toBe('2026');
    expect(safeDate(null, format)).toBe('-');
  });
});
