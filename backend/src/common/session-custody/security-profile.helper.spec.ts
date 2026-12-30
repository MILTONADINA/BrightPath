import {
  loadWebCeremonyLimits,
  WEB_CEREMONY_ENV,
} from '../../auth/web-ceremonies/ceremony-limits.config';
import {
  parseSecurityProfileParameters,
  readEffectiveSecurityParameters,
  SECURITY_PARAMETER_ENV,
  SECURITY_PARAMETER_KEYS,
  type SecurityProfileVersion,
} from './security-profile.helper';
import {
  compareWithApprovedProfile,
  summariseComparison,
  valueSatisfiesRule,
} from './security-profile-comparison.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const OPS_KEYS_001 = {
  entries: {
    'bff.session.idle_seconds': { min: 60, max: 3600 },
    'bff.session.absolute_seconds': { min: 3600, max: 43200 },
    'bff.session.login_attempt_seconds': { min: 30, max: 300 },
    'bff.session.refresh_attempt_seconds': { min: 5, max: 30 },
    'bff.provider.timeout_ms': { allowed: [10000] },
  },
  required_provider_features: [] as string[],
};
const ENV = {
  BFF_IDLE_TIMEOUT_SECONDS: '3600',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  BFF_LOGIN_ATTEMPT_SECONDS: '300',
  BFF_REFRESH_ATTEMPT_SECONDS: '30',
  BFF_PROVIDER_TIMEOUT_MS: '10000',
};
const profile = (
  over: Partial<SecurityProfileVersion> = {},
): SecurityProfileVersion => ({
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  version: 3,
  evidenceMaxAgeSeconds: 3600,
  parameters: OPS_KEYS_001,
  ...over,
});
const compare = (
  env: Record<string, string>,
  p: SecurityProfileVersion | null = profile(),
) =>
  compareWithApprovedProfile({
    effective: readEffectiveSecurityParameters(env),
    profile: p,
    providerEvidence: [],
    now: NOW,
  });

describe('BPA-SESSION-CUSTODY FR-004 versioned configuration, no compiled defaults', () => {
  it('FR-004: every catalogue key maps to a distinct environment variable', () => {
    const names = Object.values(SECURITY_PARAMETER_ENV);
    expect(new Set(names).size).toBe(names.length);
    expect(SECURITY_PARAMETER_KEYS.length).toBe(names.length);
  });

  it('FR-004: the BFF ceremony keys compare the variables the ceremony reader reads (one vocabulary, AUTH-CEREMONY-LIFETIMES)', () => {
    expect([
      SECURITY_PARAMETER_ENV['bff.ceremony.recovery_link_seconds'],
      SECURITY_PARAMETER_ENV['bff.ceremony.setup_link_seconds'],
      SECURITY_PARAMETER_ENV['bff.ceremony.issue_limit'],
      SECURITY_PARAMETER_ENV['bff.ceremony.claim_attempts'],
    ]).toEqual([
      WEB_CEREMONY_ENV.recoveryLinkSeconds,
      WEB_CEREMONY_ENV.setupLinkSeconds,
      WEB_CEREMONY_ENV.ceremonyIssueLimit,
      WEB_CEREMONY_ENV.ceremonyClaimAttempts,
    ]);
    // The retired names are accepted by no reader. Proved by behaviour, not by
    // reading source text (INV-VERIFY-024): a deployment that still sets only
    // the retired names is unconfigured for both readers.
    const valid: Record<string, string> = {
      [WEB_CEREMONY_ENV.recoveryLinkSeconds]: '1800',
      BFF_INVITATION_EXPIRY_SECONDS: '259200',
      [WEB_CEREMONY_ENV.setupLinkSeconds]: '259200',
      [WEB_CEREMONY_ENV.ceremonyIssueLimit]: '3',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      [WEB_CEREMONY_ENV.ceremonyClaimAttempts]: '3',
      BFF_VERIFICATION_LIMIT: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
    };
    expect(loadWebCeremonyLimits(valid)).not.toBeNull();
    const retiredOnly: Record<string, string> = { ...valid };
    delete retiredOnly[WEB_CEREMONY_ENV.recoveryLinkSeconds];
    delete retiredOnly[WEB_CEREMONY_ENV.setupLinkSeconds];
    for (const link of ['RECOVERY', 'SETUP'])
      retiredOnly[`BFF_CEREMONY_${link}_LINK_SECONDS`] = '1800';
    expect(loadWebCeremonyLimits(retiredOnly)).toBeNull();
    const effective = readEffectiveSecurityParameters(retiredOnly);
    expect(effective['bff.ceremony.recovery_link_seconds']).toEqual({
      value: null,
      origin: 'unset',
    });
    expect(effective['bff.ceremony.setup_link_seconds']).toEqual({
      value: null,
      origin: 'unset',
    });
  });

  it('FR-004: a missing variable reads as unset with a null value, never a default', () => {
    const eff = readEffectiveSecurityParameters({});
    expect(Array.from(SECURITY_PARAMETER_KEYS).length).toBeGreaterThan(0);
    for (const key of SECURITY_PARAMETER_KEYS) {
      expect(eff[key]).toEqual({ value: null, origin: 'unset' });
    }
  });

  it('FR-004: OPS-KEYS-001 values are accepted only as profile data', () => {
    const parsed = parseSecurityProfileParameters(OPS_KEYS_001);
    expect(parsed.ok).toBe(true);
  });

  it('FR-004: the closed schema rejects unknown keys and malformed rules', () => {
    const parsed = parseSecurityProfileParameters({
      entries: {
        'bff.session.idle_seconds': { min: 10, max: 5 },
        'bff.made_up': { allowed: [1] },
        'bff.provider.timeout_ms': { allowed: [] },
        'bff.ceremony.issue_limit': { value: 3 },
      },
      required_provider_features: 'x',
      extra: true,
    });
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.errors).toEqual(
      expect.arrayContaining([
        'unknown_top_level_key:extra',
        'entry_range_invalid:bff.session.idle_seconds',
        'unknown_parameter:bff.made_up',
        'entry_allowed_empty:bff.provider.timeout_ms',
        'entry_shape_unknown:bff.ceremony.issue_limit',
        'required_provider_features_invalid',
      ]),
    );
  });

  it('FR-004: a non-object parameters value is rejected', () => {
    expect(parseSecurityProfileParameters(null)).toEqual({
      ok: false,
      errors: ['parameters_not_object'],
    });
  });
});

describe('BPA-SESSION-CUSTODY FR-005 / US-34.2 activation comparison', () => {
  it('US-34.2: a fully bound configuration passes and records the profile version', () => {
    const v = compare(ENV);
    expect(v.ok).toBe(true);
    expect(summariseComparison(v)).toEqual({
      profileVersion: 3,
      unboundConstants: 0,
      outOfSet: 0,
      unconfigured: 0,
      unsupportedFeatures: 0,
      activationAllowed: true,
    });
  });

  it('FR-005: a configured parameter without an approved entry is an unbound constant', () => {
    const v = compare({ ...ENV, BFF_CEREMONY_ISSUE_LIMIT: '3' });
    expect(v.ok).toBe(false);
    expect(v.unbound).toEqual(['bff.ceremony.issue_limit']);
  });

  it('FR-005: a compiled constant is unbound even when the profile approves its value', () => {
    const v = compareWithApprovedProfile({
      effective: {
        ...readEffectiveSecurityParameters(ENV),
        'bff.provider.timeout_ms': { value: 10000, origin: 'compiled' },
      },
      profile: profile(),
      providerEvidence: [],
      now: NOW,
    });
    expect(v.unbound).toEqual(['bff.provider.timeout_ms']);
  });

  it('FR-005: lengthening beyond the approved value is out of set; shortening is allowed', () => {
    expect(
      compare({ ...ENV, BFF_IDLE_TIMEOUT_SECONDS: '7200' }).outOfSet,
    ).toEqual(['bff.session.idle_seconds']);
    expect(compare({ ...ENV, BFF_IDLE_TIMEOUT_SECONDS: '1800' }).ok).toBe(true);
  });

  it('FR-005: an approved entry with no configured value is refused', () => {
    const rest: Record<string, string> = { ...ENV };
    delete rest.BFF_PROVIDER_TIMEOUT_MS;
    expect(compare(rest).unconfigured).toEqual(['bff.provider.timeout_ms']);
  });

  it('FR-005: a required provider feature without evidence is unsupported', () => {
    const p = profile({
      parameters: {
        ...OPS_KEYS_001,
        required_provider_features: ['refresh_reuse_window'],
      },
    });
    const refused = compare(ENV, p);
    expect(refused.unsupportedFeatures).toEqual(['refresh_reuse_window']);
    const blankEvidence = compareWithApprovedProfile({
      effective: readEffectiveSecurityParameters(ENV),
      profile: p,
      providerEvidence: [{ feature: 'refresh_reuse_window', evidenceId: '' }],
      now: NOW,
    });
    expect(blankEvidence.ok).toBe(false);
  });

  it('FR-005: no bound profile refuses activation', () => {
    const v = compare(ENV, null);
    expect(v).toMatchObject({
      ok: false,
      profileMissing: true,
      profileVersion: null,
    });
  });

  it('FR-005: stale evidence or a profile without evidence_max_age_seconds refuses activation', () => {
    const stale = compareWithApprovedProfile({
      effective: readEffectiveSecurityParameters(ENV),
      profile: profile(),
      providerEvidence: [],
      evidenceCreatedAt: new Date(NOW.getTime() - 3601 * 1000),
      now: NOW,
    });
    expect(stale.evidenceStale).toBe(true);
    expect(
      compare(ENV, profile({ evidenceMaxAgeSeconds: 0 })).evidenceStale,
    ).toBe(true);
  });

  it('FR-005: rule matching handles sets and ranges', () => {
    expect(valueSatisfiesRule('HS256', { allowed: ['HS256'] })).toBe(true);
    expect(valueSatisfiesRule('10', { min: 1, max: 20 })).toBe(false);
  });
});
