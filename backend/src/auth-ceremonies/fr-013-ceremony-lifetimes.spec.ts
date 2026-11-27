import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import { requireCeremonyConfig } from './ceremony-config.provider';
import {
  CEREMONY_CONFIG_VARIABLES,
  CEREMONY_HASH_KEY_VARIABLE,
  ceremonyTtlSeconds,
  loadCeremonyConfig,
} from './ceremony-lifetimes.config';
import { ErrorCode } from '../common/errors/error-codes';

// FR-013 (AUTH-CEREMONY-LIFETIMES): release-1 values are configuration only,
// never code defaults; a missing or malformed value leaves ceremonies unavailable.

describe('FR-013 ceremony lifetimes and budgets are configuration, not code defaults', () => {
  it('accepts the approved release-1 profile values', () => {
    const result = loadCeremonyConfig(APPROVED_ENV);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const c = result.config;
    expect(ceremonyTtlSeconds(c, 'recovery')).toBe(1800);
    expect(ceremonyTtlSeconds(c, 'setup')).toBe(259200);
    expect([c.issuanceLimit, c.issuanceWindowSeconds]).toEqual([3, 3600]);
    expect(c.claimAttempts).toBe(3);
    expect([c.verificationLimit, c.verificationWindowSeconds]).toEqual([
      3, 900,
    ]);
    expect(Object.isFrozen(c)).toBe(true);
  });

  it('has no code default: an empty environment names every variable and stays unavailable', () => {
    const result = loadCeremonyConfig({});
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect([...result.invalid].sort()).toEqual(
      [...CEREMONY_CONFIG_VARIABLES, CEREMONY_HASH_KEY_VARIABLE].sort(),
    );
    expect(() => requireCeremonyConfig(result)).toThrow(
      expect.objectContaining({ code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE }),
    );
  });

  it.each(CEREMONY_CONFIG_VARIABLES.map((v) => [v]))(
    'rejects a malformed %s',
    (name) => {
      for (const bad of ['0', '-1', '1.5', 'abc', '']) {
        const result = loadCeremonyConfig({ ...APPROVED_ENV, [name]: bad });
        expect(result).toEqual({ ok: false, invalid: [name] });
      }
    },
  );

  it('rejects a short hash key and never echoes its value', () => {
    const short = Buffer.alloc(16, 1).toString('base64url');
    const result = loadCeremonyConfig({
      ...APPROVED_ENV,
      [CEREMONY_HASH_KEY_VARIABLE]: short,
    });
    expect(result).toEqual({
      ok: false,
      invalid: [CEREMONY_HASH_KEY_VARIABLE],
    });
    expect(JSON.stringify(result)).not.toContain(short);
  });
});
