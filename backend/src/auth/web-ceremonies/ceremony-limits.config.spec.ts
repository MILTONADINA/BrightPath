import * as identityConfig from '../../identity/identity-ceremony.config';
import {
  BFF_RECOVERY_LINK_ENV,
  WEB_CEREMONY_ENV,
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
    ['zero recovery link', { BFF_RECOVERY_LINK_SECONDS: '0' }],
    ['fractional recovery link', { BFF_RECOVERY_LINK_SECONDS: '1.5' }],
    ['recovery link above 30 days', { BFF_RECOVERY_LINK_SECONDS: '2592001' }],
    ['missing claim attempts', { BFF_CEREMONY_CLAIM_ATTEMPTS: undefined }],
    ['setup outliving the invitation', { BFF_SETUP_LINK_SECONDS: '259201' }],
  ])('returns null for %s', (_label, over) => {
    expect(loadWebCeremonyLimits({ ...ENV, ...over })).toBeNull();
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
