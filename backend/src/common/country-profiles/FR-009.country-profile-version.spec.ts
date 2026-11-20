import {
  COUNTRY_PROFILE_DEPENDENT_CLAIMS,
  validateCountryProfileVersion,
} from './profile-proposal.validator';

const REF = `evidence/ke-primary.md@sha256:${'b'.repeat(64)}`;

function profile(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    country_code: 'KE',
    version: 3,
    institution_types: ['primary_day'],
    locales: ['en-KE'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: { zone: 'Africa/Nairobi' },
    calendar_policy: { civil: 'gregorian' },
    phone_rules: { pattern_set: 'ke' },
    address_rules: { model: 'free_text' },
    name_rules: { split: 'none' },
    label_sets: { family: 'configurable' },
    currencies: ['KES'],
    device_envelope_ref: REF,
    evidence_refs: Object.fromEntries(
      COUNTRY_PROFILE_DEPENDENT_CLAIMS.map((c) => [c, [REF]]),
    ),
    status: 'EVIDENCED',
    ...over,
  };
}

describe('Feature 11 FR-009 (BP-COUNTRY-PROFILE-EVIDENCE-001)', () => {
  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 requires every listed facet to carry an evidence slot', () => {
    expect([...COUNTRY_PROFILE_DEPENDENT_CLAIMS].sort()).toEqual(
      [
        'institution_types',
        'locales',
        'scripts',
        'direction',
        'timezone_policy',
        'calendar_policy',
        'phone_rules',
        'address_rules',
        'name_rules',
        'label_sets',
        'currencies',
        'device_envelope',
      ].sort(),
    );
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 keys a profile by alpha-2 code plus a positive integer version', () => {
    expect(validateCountryProfileVersion(profile()).valid).toBe(true);
    for (const code of ['KEN', 'ke', '', 'ZZ', 5, undefined]) {
      expect(
        validateCountryProfileVersion(profile({ country_code: code })).reasons,
      ).toContain('COUNTRY_CODE_INVALID');
    }
    for (const v of [0, -1, 1.5, '2', undefined]) {
      expect(
        validateCountryProfileVersion(profile({ version: v })).reasons,
      ).toContain('VERSION_NOT_POSITIVE_INTEGER');
    }
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 refuses a profile missing any listed facet', () => {
    const cases: Array<[string, string]> = [
      ['institution_types', 'INSTITUTION_TYPES_MISSING'],
      ['locales', 'LOCALES_MISSING'],
      ['scripts', 'SCRIPTS_INVALID'],
      ['direction', 'DIRECTION_INVALID'],
      ['timezone_policy', 'TIMEZONE_POLICY_MISSING'],
      ['calendar_policy', 'CALENDAR_POLICY_MISSING'],
      ['phone_rules', 'PHONE_RULES_MISSING'],
      ['address_rules', 'ADDRESS_RULES_MISSING'],
      ['name_rules', 'NAME_RULES_MISSING'],
      ['currencies', 'CURRENCIES_INVALID'],
    ];
    for (const [field, reason] of cases) {
      const p = profile();
      delete p[field];
      expect(validateCountryProfileVersion(p).reasons).toContain(reason);
    }
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 keeps a claim unavailable when its evidence is absent', () => {
    const refs: Record<string, unknown> = {
      ...(profile().evidence_refs as Record<string, unknown>),
    };
    delete refs.phone_rules;
    refs.currencies = [];
    const verdict = validateCountryProfileVersion(
      profile({ status: 'PROPOSAL', evidence_refs: refs }),
    );
    expect(verdict.valid).toBe(true);
    expect([...verdict.unavailable_claims].sort()).toEqual([
      'currencies',
      'phone_rules',
    ]);
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 refuses an EVIDENCED profile with any unsupported claim or no device envelope', () => {
    const refs: Record<string, unknown> = {
      ...(profile().evidence_refs as Record<string, unknown>),
    };
    delete refs.name_rules;
    const v = validateCountryProfileVersion(profile({ evidence_refs: refs }));
    expect(v.valid).toBe(false);
    expect(v.reasons).toContain('EVIDENCED_CLAIM_WITHOUT_EVIDENCE');
    expect(v.unavailable_claims).toEqual(['name_rules']);
    expect(
      validateCountryProfileVersion(profile({ device_envelope_ref: null }))
        .reasons,
    ).toContain('EVIDENCED_WITHOUT_DEVICE_ENVELOPE');
  });

  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-009 treats a non-content-addressed reference as no evidence', () => {
    const refs = {
      ...(profile().evidence_refs as Record<string, unknown>),
      scripts: ['just-a-path.md'],
    };
    const v = validateCountryProfileVersion(
      profile({ status: 'PROPOSAL', evidence_refs: refs }),
    );
    expect(v.reasons).toContain('EVIDENCE_REF_MALFORMED');
    expect(v.unavailable_claims).toContain('scripts');
  });
});
