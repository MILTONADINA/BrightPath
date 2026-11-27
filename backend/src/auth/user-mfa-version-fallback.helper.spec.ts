import {
  deriveAppliedMfaFactorVersion,
  MFA_FACTOR_DEFAULT_VERSION,
} from './user-mfa-version-fallback.helper';

describe('deriveAppliedMfaFactorVersion', () => {
  const at = new Date('2026-01-01T00:00:00Z');

  it('is stable for the same factor material and a safe positive integer', () => {
    const v = deriveAppliedMfaFactorVersion('f-1', 'enc', at);
    expect(v).toBe(deriveAppliedMfaFactorVersion('f-1', 'enc', at));
    expect(Number.isSafeInteger(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(MFA_FACTOR_DEFAULT_VERSION);
  });

  it('changes when the secret rotates or the factor is mutated', () => {
    const base = deriveAppliedMfaFactorVersion('f-1', 'enc', at);
    expect(deriveAppliedMfaFactorVersion('f-1', 'enc2', at)).not.toBe(base);
    expect(
      deriveAppliedMfaFactorVersion('f-1', 'enc', new Date(at.getTime() + 1)),
    ).not.toBe(base);
    expect(deriveAppliedMfaFactorVersion('f-2', 'enc', at)).not.toBe(base);
  });

  it('accepts absent secret and timestamp without colliding with present ones', () => {
    const empty = deriveAppliedMfaFactorVersion('f-1', null, null);
    expect(Number.isSafeInteger(empty)).toBe(true);
    expect(empty).not.toBe(deriveAppliedMfaFactorVersion('f-1', 'enc', at));
  });
});
