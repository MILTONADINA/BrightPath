import { describe, it, expect } from 'vitest';
import {
  defaultMpesaAmount,
  mpesaAmountIssue,
} from '@/components/fees/mpesa-amount';

/**
 * M-Pesa/Daraja takes whole KES and MpesaInitiateDto is `@IsInt() @Min(1)`,
 * enforced by the global ValidationPipe before any service code runs. The
 * dialog used to seed its field with the raw balance, so a 1499.50 invoice
 * pre-filled 1499.5 and the DEFAULT action was rejected at the boundary with a
 * message the payer could not act on. Flutter already had this rule; the portal
 * was the divergent surface.
 */
describe('defaultMpesaAmount', () => {
  it('REGRESSION: floors a fractional balance instead of pre-filling cents', () => {
    expect(defaultMpesaAmount('1499.50')).toBe('1499');
  });

  it('leaves a whole balance untouched', () => {
    expect(defaultMpesaAmount('2000.00')).toBe('2000');
  });

  it('offers nothing when the balance is below one shilling', () => {
    // @Min(1) would reject it, so pre-filling 0 only invites a failed attempt.
    expect(defaultMpesaAmount('0.50')).toBe('');
    expect(defaultMpesaAmount('0.00')).toBe('');
  });

  it('tolerates a missing or non-finite balance', () => {
    expect(defaultMpesaAmount(undefined)).toBe('');
    expect(defaultMpesaAmount(null)).toBe('');
    expect(defaultMpesaAmount(Number.NaN)).toBe('');
  });
});

describe('mpesaAmountIssue', () => {
  it('REGRESSION: refuses a fractional amount before the request is sent', () => {
    expect(mpesaAmountIssue('1499.50', '2000.00')).toBe('fractional');
  });

  it('accepts a whole amount within the balance', () => {
    expect(mpesaAmountIssue('1499', '1499.50')).toBeNull();
  });

  it('refuses more than the outstanding balance, matching the server ceiling', () => {
    expect(mpesaAmountIssue('2001', '2000.00')).toBe('above-balance');
  });

  it('refuses empty, zero, negative and non-numeric entries', () => {
    for (const raw of ['', '   ', '0', '-5', 'abc']) {
      expect(mpesaAmountIssue(raw, '2000.00')).toBe('invalid');
    }
  });

  it('does not impose a ceiling when the balance is unknown', () => {
    // The server still checks; the client must not block a legitimate payment
    // just because it could not read the balance.
    expect(mpesaAmountIssue('500', undefined)).toBeNull();
  });
});
