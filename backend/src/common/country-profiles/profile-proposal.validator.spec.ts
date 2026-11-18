import {
  COUNTRY_PROFILE_CATALOGUE_STATUSES,
  COUNTRY_PROFILE_DEPENDENT_CLAIMS,
  isAdmissibleForRuntimeRelease,
  isContentAddressedEvidenceRef,
  isCountryProfileCatalogueStatus,
  validateCountryProfileVersion,
  validateTargetProfileProposal,
} from './profile-proposal.validator';

const REF = `docs/evidence/ke-primary.md@sha256:${'a'.repeat(64)}`;

function version(over: Record<string, unknown> = {}): Record<string, any> {
  return {
    country_code: 'KE',
    version: 1,
    institution_types: ['primary_day'],
    locales: ['en-KE', 'sw-KE'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: { zone: 'Africa/Nairobi' },
    calendar_policy: {},
    phone_rules: {},
    address_rules: {},
    name_rules: {},
    label_sets: {},
    currencies: ['KES'],
    device_envelope_ref: REF,
    evidence_refs: Object.fromEntries(
      COUNTRY_PROFILE_DEPENDENT_CLAIMS.map((c) => [c, [REF]]),
    ),
    status: 'EVIDENCED',
    ...over,
  };
}

describe('catalogue status and evidence refs', () => {
  it('knows exactly PROPOSAL, EVIDENCED and RETIRED (ENABLED is not a catalogue state)', () => {
    expect([...COUNTRY_PROFILE_CATALOGUE_STATUSES]).toEqual([
      'PROPOSAL',
      'EVIDENCED',
      'RETIRED',
    ]);
    expect(isCountryProfileCatalogueStatus('EVIDENCED')).toBe(true);
    expect(isCountryProfileCatalogueStatus('ENABLED')).toBe(false);
    expect(isCountryProfileCatalogueStatus(1)).toBe(false);
  });
  it('accepts only path@sha256:<64 lowercase hex> refs', () => {
    expect(isContentAddressedEvidenceRef(REF)).toBe(true);
    for (const bad of [
      'x',
      `a b@sha256:${'a'.repeat(64)}`,
      `a@sha256:${'A'.repeat(64)}`,
      `a@sha256:${'a'.repeat(63)}`,
      `@sha256:${'a'.repeat(64)}`,
      5,
    ]) {
      expect(isContentAddressedEvidenceRef(bad)).toBe(false);
    }
  });
});

describe('validateCountryProfileVersion', () => {
  it('accepts a fully evidenced version', () => {
    expect(validateCountryProfileVersion(version())).toEqual({
      valid: true,
      reasons: [],
      unavailable_claims: [],
    });
  });
  it('refuses a non-object and reports every claim unavailable', () => {
    for (const input of [null, 'x', [], 3]) {
      const v = validateCountryProfileVersion(input);
      expect(v.valid).toBe(false);
      expect(v.reasons).toEqual(['RECORD_NOT_AN_OBJECT']);
      expect(v.unavailable_claims).toEqual(COUNTRY_PROFILE_DEPENDENT_CLAIMS);
    }
  });
  it('freezes the verdict', () => {
    const v = validateCountryProfileVersion(version());
    expect(Object.isFrozen(v)).toBe(true);
  });
  it('refuses ENABLED as a catalogue state and unknown statuses', () => {
    expect(
      validateCountryProfileVersion(version({ status: 'ENABLED' })).reasons,
    ).toContain('STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE');
    expect(
      validateCountryProfileVersion(version({ status: 'LIVE' })).reasons,
    ).toContain('STATUS_UNKNOWN');
    expect(
      validateCountryProfileVersion(version({ status: undefined })).reasons,
    ).toContain('STATUS_UNKNOWN');
  });
  it.each<[string, Record<string, unknown>, string]>([
    ['bad country code', { country_code: 'XX1' }, 'COUNTRY_CODE_INVALID'],
    ['lowercase country code', { country_code: 'ke' }, 'COUNTRY_CODE_INVALID'],
    ['zero version', { version: 0 }, 'VERSION_NOT_POSITIVE_INTEGER'],
    ['fractional version', { version: 1.5 }, 'VERSION_NOT_POSITIVE_INTEGER'],
    ['string version', { version: '1' }, 'VERSION_NOT_POSITIVE_INTEGER'],
    [
      'no institution types',
      { institution_types: [] },
      'INSTITUTION_TYPES_MISSING',
    ],
    ['no locales', { locales: [''] }, 'LOCALES_MISSING'],
    ['empty scripts', { scripts: [] }, 'SCRIPTS_INVALID'],
    ['malformed script', { scripts: ['latin'] }, 'SCRIPTS_INVALID'],
    ['bad direction', { direction: 'TTB' }, 'DIRECTION_INVALID'],
    [
      'no timezone policy',
      { timezone_policy: null },
      'TIMEZONE_POLICY_MISSING',
    ],
    ['no calendar policy', { calendar_policy: 'x' }, 'CALENDAR_POLICY_MISSING'],
    ['no phone rules', { phone_rules: undefined }, 'PHONE_RULES_MISSING'],
    ['no address rules', { address_rules: [] }, 'ADDRESS_RULES_MISSING'],
    ['no name rules', { name_rules: 1 }, 'NAME_RULES_MISSING'],
    ['no label sets', { label_sets: null }, 'LABEL_SETS_MISSING'],
    ['no currencies', { currencies: [] }, 'CURRENCIES_INVALID'],
    ['lowercase currency', { currencies: ['kes'] }, 'CURRENCIES_INVALID'],
    [
      'non content-addressed envelope',
      { device_envelope_ref: 'x' },
      'DEVICE_ENVELOPE_REF_INVALID',
    ],
    ['no evidence map', { evidence_refs: null }, 'EVIDENCE_REFS_MISSING'],
  ])('refuses %s', (_n, over, reason) => {
    expect(validateCountryProfileVersion(version(over)).reasons).toContain(
      reason,
    );
  });
  it('accepts RTL and multiple scripts', () => {
    expect(
      validateCountryProfileVersion(
        version({ direction: 'RTL', scripts: ['Arab', 'Latn'] }),
      ).valid,
    ).toBe(true);
  });

  describe('evidence', () => {
    const without = (claim: string) => {
      const refs = { ...version().evidence_refs };
      delete refs[claim];
      return refs;
    };
    it('a PROPOSAL may leave claims unevidenced; each is reported unavailable', () => {
      const v = validateCountryProfileVersion(
        version({
          status: 'PROPOSAL',
          device_envelope_ref: null,
          evidence_refs: without('currencies'),
        }),
      );
      expect(v.valid).toBe(true);
      expect(v.unavailable_claims).toEqual(['currencies']);
    });
    it('an empty ref list is the same as no evidence', () => {
      const refs = { ...version().evidence_refs, locales: [] };
      const v = validateCountryProfileVersion(
        version({ status: 'PROPOSAL', evidence_refs: refs }),
      );
      expect(v.unavailable_claims).toEqual(['locales']);
    });
    it('malformed refs are refused and their claim stays unavailable', () => {
      for (const bad of ['not-an-array', ['not-a-ref'], [REF, 5]]) {
        const refs = { ...version().evidence_refs, scripts: bad };
        const v = validateCountryProfileVersion(
          version({ status: 'PROPOSAL', evidence_refs: refs }),
        );
        expect(v.reasons).toContain('EVIDENCE_REF_MALFORMED');
        expect(v.unavailable_claims).toContain('scripts');
      }
    });
    it('EVIDENCED requires evidence for every claim and a device envelope', () => {
      const missing = validateCountryProfileVersion(
        version({ evidence_refs: without('currencies') }),
      );
      expect(missing.reasons).toContain('EVIDENCED_CLAIM_WITHOUT_EVIDENCE');
      expect(missing.unavailable_claims).toEqual(['currencies']);
      expect(
        validateCountryProfileVersion(version({ device_envelope_ref: null }))
          .reasons,
      ).toContain('EVIDENCED_WITHOUT_DEVICE_ENVELOPE');
      expect(
        validateCountryProfileVersion(
          version({ device_envelope_ref: undefined }),
        ).reasons,
      ).toContain('EVIDENCED_WITHOUT_DEVICE_ENVELOPE');
    });
  });
});

describe('validateTargetProfileProposal', () => {
  const proposal = (over: Record<string, unknown> = {}) => ({
    country_code: 'UG',
    cohort_label: 'rural primary day',
    research_refs: [REF],
    approver: 'product-owner',
    approved_at: '2026-11-01T00:00:00Z',
    status: 'PROPOSAL',
    ...over,
  });
  it('accepts a complete proposal with no build artifact', () => {
    expect(validateTargetProfileProposal(proposal())).toEqual({
      valid: true,
      reasons: [],
    });
  });
  it('refuses a non-object', () => {
    for (const input of [null, 'x', 7, []]) {
      expect(validateTargetProfileProposal(input)).toEqual({
        valid: false,
        reasons: ['PROPOSAL_NOT_AN_OBJECT'],
      });
    }
  });
  it.each<[string, Record<string, unknown>, string]>([
    ['bad country', { country_code: 'uganda' }, 'COUNTRY_CODE_INVALID'],
    ['no cohort', { cohort_label: ' ' }, 'COHORT_MISSING'],
    ['no research refs', { research_refs: [] }, 'RESEARCH_REFS_INVALID'],
    [
      'non-array research refs',
      { research_refs: REF },
      'RESEARCH_REFS_INVALID',
    ],
    [
      'non content-addressed research ref',
      { research_refs: [REF, 'x'] },
      'RESEARCH_REFS_INVALID',
    ],
    ['no approver', { approver: '' }, 'APPROVER_MISSING'],
    ['bad approval time', { approved_at: 'later' }, 'APPROVED_AT_INVALID'],
    ['labelled enabled', { status: 'ENABLED' }, 'PROPOSAL_LABELLED_ENABLED'],
    ['wrong status', { status: 'EVIDENCED' }, 'PROPOSAL_STATUS_INVALID'],
    ['no status', { status: undefined }, 'PROPOSAL_STATUS_INVALID'],
  ])('refuses %s', (_n, over, reason) => {
    const v = validateTargetProfileProposal(proposal(over));
    expect(v.valid).toBe(false);
    expect(v.reasons).toContain(reason);
  });
});

describe('isAdmissibleForRuntimeRelease', () => {
  it('never admits anything, whatever it is given', () => {
    for (const input of [
      version(),
      { status: 'ENABLED' },
      null,
      undefined,
      { admissible: true },
    ]) {
      const v = isAdmissibleForRuntimeRelease(input);
      expect(v).toEqual({
        admissible: false,
        reason: 'PROPOSAL_NOT_RELEASE_ADMISSIBLE',
        reasons: ['PROPOSAL_NOT_RELEASE_ADMISSIBLE'],
      });
      expect(Object.isFrozen(v)).toBe(true);
    }
  });
});
