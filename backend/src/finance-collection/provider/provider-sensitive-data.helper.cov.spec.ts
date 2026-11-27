import { ErrorCode } from '../../common/errors/error-codes';
import {
  containsCardNumber,
  holdsCardOrCredential,
  redactForLog,
  refuseCardOrCredential,
} from './provider-sensitive-data.helper';

const VISA = '4111 1111 1111 1111';
const NOT_LUHN = '4111 1111 1111 1112';

describe('containsCardNumber', () => {
  it('finds a Luhn-valid number with spaces or dashes and ignores other digit runs', () => {
    expect(containsCardNumber(`pay ${VISA} now`)).toBe(true);
    expect(containsCardNumber('4111-1111-1111-1111')).toBe(true);
    expect(containsCardNumber(NOT_LUHN)).toBe(false);
    expect(containsCardNumber('order 12345')).toBe(false);
  });

  it('never treats an opaque uuid as card data', () => {
    expect(containsCardNumber('41111111-1111-4111-8111-111111111111')).toBe(
      false,
    );
  });
});

describe('holdsCardOrCredential', () => {
  it('flags credential-shaped keys and card numbers at any bounded depth', () => {
    expect(holdsCardOrCredential({ cvv: '123' })).toBe(true);
    expect(holdsCardOrCredential({ Client_Secret: 'x' })).toBe(true);
    expect(holdsCardOrCredential({ a: { b: [{ note: VISA }] } })).toBe(true);
    expect(holdsCardOrCredential([NOT_LUHN, 'ok', 7, null])).toBe(false);
    expect(
      holdsCardOrCredential({ amount: '10.00', currency: 'KES', ref: null }),
    ).toBe(false);
    expect(holdsCardOrCredential(undefined)).toBe(false);
  });

  it('refuses what is nested too deeply to inspect', () => {
    let deep: unknown = 'x';
    for (let i = 0; i < 8; i++) deep = { n: deep };
    expect(holdsCardOrCredential(deep)).toBe(true);
    expect(holdsCardOrCredential({ a: { b: { c: 'x' } } })).toBe(false);
  });
});

describe('refuseCardOrCredential', () => {
  it('throws a generic refusal that never echoes the content', () => {
    try {
      refuseCardOrCredential({ note: VISA });
      throw new Error('should have refused');
    } catch (e) {
      const err = e as { code: string; message: string };
      expect(err.code).toBe(ErrorCode.FINANCE_PROVIDER_SENSITIVE_DATA_REFUSED);
      expect(err.message).not.toContain('4111');
    }
    expect(() => refuseCardOrCredential({ amount: '5' })).not.toThrow();
  });
});

describe('redactForLog', () => {
  it('masks card numbers and long key-like strings, keeping short identifiers', () => {
    expect(redactForLog(`card ${VISA} ok`)).toBe('card [redacted]ok');
    expect(redactForLog(`id ${NOT_LUHN}`)).toContain(NOT_LUHN);
    expect(redactForLog(`key ${'A'.repeat(41)} end`)).toBe(
      'key [redacted] end',
    );
    expect(redactForLog('evt_123')).toBe('evt_123');
  });

  it('bounds the line length', () => {
    expect(redactForLog('word '.repeat(100))).toHaveLength(200);
  });
});
