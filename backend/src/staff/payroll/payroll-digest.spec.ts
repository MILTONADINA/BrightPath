import { canonicalJson, payrollDigest } from './payroll-digest';

describe('payroll content digest (no binary floating point)', () => {
  it('FR-011: canonical JSON refuses non-integer numbers so a float can never enter a digest', () => {
    expect(() => canonicalJson({ amount: 10.5 })).toThrow('non-integer');
    expect(() => canonicalJson({ amount: Number.NaN })).toThrow('non-integer');
    expect(() =>
      canonicalJson({ amount: Number.MAX_SAFE_INTEGER + 2 }),
    ).toThrow('non-integer');
  });

  it('FR-011: canonical JSON keeps money as strings and allows integer counters such as versions', () => {
    expect(canonicalJson({ b: '1.00', a: 2 })).toBe('{"a":2,"b":"1.00"}');
    expect(payrollDigest({ amount: '1000.00', version: 3 })).toBe(
      payrollDigest({ version: 3, amount: '1000.00' }),
    );
  });
});
