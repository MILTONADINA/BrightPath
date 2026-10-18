import { maskPhone, scrubPhoneNumbers } from './pii-mask.util';

describe('maskPhone (INV-SEC-005)', () => {
  it('keeps only the last four digits', () => {
    expect(maskPhone('+254712345678')).toBe('+********5678');
    expect(maskPhone('0712345678')).toBe('******5678');
  });

  it('never echoes the leading digits, even when the number is formatted', () => {
    // A lookahead-based mask leaves '+254 712 345 678' almost untouched.
    expect(maskPhone('254 712 345 678')).toBe('*** *** **5 678');
    for (const phone of ['+254712345678', '0712345678', '254 712 345 678']) {
      expect(maskPhone(phone).replace(/\D/g, '')).toBe('5678');
    }
  });

  it('masks a short value entirely and handles a missing one', () => {
    expect(maskPhone('1234')).toBe('****');
    expect(maskPhone('')).toBe('(none)');
    expect(maskPhone(undefined)).toBe('(none)');
    expect(maskPhone(null)).toBe('(none)');
  });
});

describe('scrubPhoneNumbers (INV-SEC-005)', () => {
  it('redacts a number echoed back inside provider error text', () => {
    expect(scrubPhoneNumbers('Invalid recipient 254712345678')).toBe(
      'Invalid recipient ********5678',
    );
    expect(scrubPhoneNumbers('Error: +254 712 345 678 is not reachable')).toBe(
      'Error: +*** *** **5 678 is not reachable',
    );
  });

  it('leaves short numeric detail (codes, counts) alone', () => {
    expect(scrubPhoneNumbers('HTTP 429 after 3 attempts')).toBe(
      'HTTP 429 after 3 attempts',
    );
  });

  it('is safe on text with no digits', () => {
    expect(scrubPhoneNumbers('provider unavailable')).toBe(
      'provider unavailable',
    );
  });
});
