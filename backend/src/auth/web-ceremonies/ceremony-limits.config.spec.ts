import * as identityConfig from '../../identity/identity-ceremony.config';
import { BffConfigError } from '../bff-config.helper';
import {
  BFF_RECOVERY_LINK_ENV,
  WEB_CEREMONY_BOUNDS,
  WEB_CEREMONY_ENV,
  WebCeremonyConfigError,
  linkLifetimeMs,
  loadWebCeremonyLimits,
} from './ceremony-limits.config';

const ENV: Record<string, string> = {
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

/** The error a call throws, or undefined when it returns. */
function refusal(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('loadWebCeremonyLimits (feature 05 FR-013)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('converts every configured value to milliseconds and freezes the result', () => {
    const limits = loadWebCeremonyLimits({
      ...ENV,
      BFF_RECOVERY_LINK_SECONDS: ' 600 ',
    });
    expect(limits).toEqual({
      recoveryLinkMs: 600 * 1000,
      setupLinkMs: 259200 * 1000,
      issueLimit: 3,
      issueWindowMs: 3600 * 1000,
      claimAttempts: 3,
      verifyLimit: 3,
      verifyWindowMs: 900 * 1000,
    });
    expect(Object.isFrozen(limits)).toBe(true);
    expect([
      linkLifetimeMs('PASSWORD_RECOVERY', limits!),
      linkLifetimeMs('ACCOUNT_SETUP', limits!),
    ]).toEqual([600 * 1000, 259200 * 1000]);
  });

  it.each([
    ['missing recovery link', { BFF_RECOVERY_LINK_SECONDS: undefined }],
    ['blank recovery link', { BFF_RECOVERY_LINK_SECONDS: '  ' }],
    ['missing claim attempts', { BFF_CEREMONY_CLAIM_ATTEMPTS: undefined }],
  ])('returns null for %s', (_label, over) => {
    expect(loadWebCeremonyLimits({ ...ENV, ...over })).toBeNull();
  });

  // AUTH-CEREMONY-LIFETIMES outer bounds: recovery 3600, claim attempts 5;
  // the database currently tightens these to 1800 and 3 respectively.
  // "never setup above the invitation expiry", "never verification above 5
  // per 15 minutes". A present value outside them, zero, or a non-integer
  // refuses at boot with a typed error naming only that variable.
  it.each([
    ['zero recovery link', 'BFF_RECOVERY_LINK_SECONDS', '0'],
    ['fractional recovery link', 'BFF_RECOVERY_LINK_SECONDS', '1.5'],
    ['non-numeric recovery link', 'BFF_RECOVERY_LINK_SECONDS', 'abc'],
    ['recovery link above 30 days', 'BFF_RECOVERY_LINK_SECONDS', '2592001'],
    [
      'recovery link above database ceiling',
      'BFF_RECOVERY_LINK_SECONDS',
      '1801',
    ],
    [
      'claim attempts above database ceiling',
      'BFF_CEREMONY_CLAIM_ATTEMPTS',
      '4',
    ],
    ['zero claim attempts', 'BFF_CEREMONY_CLAIM_ATTEMPTS', '0'],
    ['verification limit above 5', 'BFF_VERIFICATION_LIMIT', '6'],
    ['fractional verification limit', 'BFF_VERIFICATION_LIMIT', '2.5'],
    [
      'verification window under 15 min',
      'BFF_VERIFICATION_WINDOW_SECONDS',
      '899',
    ],
    ['zero issue limit', 'BFF_CEREMONY_ISSUE_LIMIT', '0'],
    ['setup above database ceiling', 'BFF_SETUP_LINK_SECONDS', '259201'],
  ])('refuses %s at boot, naming only %s', (_label, name, raw) => {
    const env = {
      ...ENV,
      BFF_INVITATION_EXPIRY_SECONDS: '300000',
      [name]: raw,
    };
    const error = refusal(() => loadWebCeremonyLimits(env));
    expect(error).toBeInstanceOf(WebCeremonyConfigError);
    expect(error).toBeInstanceOf(BffConfigError);
    expect((error as WebCeremonyConfigError).variable).toBe(name);
    const message = String((error as Error).message);
    expect(message).toContain(name);
    // Never a value: neither its own nor any neighbour's.
    for (const value of [raw, ...Object.values(ENV)]) {
      expect(message).not.toContain(value);
    }
  });

  it('refuses a present invalid value even when another value is absent', () => {
    expect(() =>
      loadWebCeremonyLimits({
        ...ENV,
        BFF_VERIFICATION_LIMIT: undefined,
        BFF_RECOVERY_LINK_SECONDS: '3601',
      }),
    ).toThrow(new WebCeremonyConfigError('BFF_RECOVERY_LINK_SECONDS'));
  });

  it('accepts every value exactly at its bound', () => {
    const limits = loadWebCeremonyLimits({
      ...ENV,
      BFF_RECOVERY_LINK_SECONDS: '1800',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_LIMIT: '5',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
    });
    expect(limits).toMatchObject({
      recoveryLinkMs: 1800 * 1000,
      setupLinkMs: 259200 * 1000,
      claimAttempts: 3,
      verifyLimit: 5,
      verifyWindowMs: 900 * 1000,
    });
  });

  it('still refuses setup outliving a shorter invitation', () => {
    expect(() =>
      loadWebCeremonyLimits({
        ...ENV,
        BFF_INVITATION_EXPIRY_SECONDS: '100',
        BFF_SETUP_LINK_SECONDS: '101',
      }),
    ).toThrow(new WebCeremonyConfigError('BFF_SETUP_LINK_SECONDS'));
  });

  it('bounds settings constrained by the owner decision or database', () => {
    expect(Object.keys(WEB_CEREMONY_BOUNDS).sort()).toEqual([
      'ceremonyClaimAttempts',
      'ceremonyIssueLimit',
      'recoveryLinkSeconds',
      'setupLinkSeconds',
      'verificationLimit',
      'verificationWindowSeconds',
    ]);
  });

  it('the exported WEB_CEREMONY_ENV map is exactly the set of variables the reader requires', () => {
    // The deploy tests read this map; it must be neither shorter nor longer
    // than what loadWebCeremonyLimits actually needs.
    const names = Object.values(WEB_CEREMONY_ENV);
    expect([...names].sort()).toEqual(Object.keys(ENV).sort());
    expect(names).toContain(BFF_RECOVERY_LINK_ENV);
    const required = Object.keys(ENV).filter(
      (name) => loadWebCeremonyLimits({ ...ENV, [name]: undefined }) === null,
    );
    expect(required.sort()).toEqual([...names].sort());
  });

  it('rethrows an error that is not a configuration refusal', () => {
    jest
      .spyOn(identityConfig, 'parseIdentityCeremonyConfig')
      .mockImplementation(() => {
        throw new TypeError('unexpected');
      });
    expect(() => loadWebCeremonyLimits(ENV)).toThrow(TypeError);
  });
});
