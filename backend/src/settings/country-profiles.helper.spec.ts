/**
 * Feature 11 — FR-004, FR-005, FR-006, US-11.2 behaviour tests for the locale
 * rule sets, validators, capability grants and catalogue refusals.
 * Fixtures: phone/address data for 12 countries plus Arabic and Ethiopic names.
 * The national data below is TEST rule-set data, exactly as a catalogue version
 * would carry it; the helper under test contains none of it.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

// g1's validator is replaced so these cases prove g2's own refusals; the
// constants (statuses, directions) stay the real exports.
jest.mock('../common/country-profiles/profile-proposal.validator', () => ({
  ...jest.requireActual(
    '../common/country-profiles/profile-proposal.validator',
  ),
  validateCountryProfileVersion: jest.fn((record: { status?: string }) =>
    record.status === 'ENABLED'
      ? {
          valid: false,
          reasons: ['STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE'],
          unavailable_claims: [],
        }
      : { valid: true, reasons: [], unavailable_claims: [] },
  ),
}));

import {
  NOT_RECORDED_LABEL,
  normalizeIdentifier,
  parseLocaleRuleSet,
  phoneNotAcceptedMessage,
  validateAddress,
  validateContact,
  validateLabelFieldRequirement,
  validateLabelSet,
  validateName,
  type LocaleRuleSet,
} from './country-profiles-locale.helper';
import {
  COUNTRY_PROFILE_CAPABILITIES,
  holdsCountryProfileCapability,
} from '../common/capabilities/country-profiles.capabilities';
import {
  catalogueUpsertRefusals,
  decodeCatalogueCursor,
  encodeCatalogueCursor,
  stableJson,
  toValidatorRecord,
} from './country-profiles.helper';
import type { CountryProfileUpsertDto } from './dto/country-profiles.dto';

type PhoneFixture = {
  code: string;
  calling: string;
  trunk: string | null;
  lengths: number[];
  leading: string[];
  groups: number[];
  international: string;
  local: string;
  canonical: string;
};

const PHONE_FIXTURES: PhoneFixture[] = [
  {
    code: 'NG',
    calling: '234',
    trunk: '0',
    lengths: [10],
    leading: ['7', '8', '9'],
    groups: [3, 3, 4],
    international: '+234 803 123 4567',
    local: '0803-123-4567',
    canonical: '+2348031234567',
  },
  {
    code: 'EG',
    calling: '20',
    trunk: '0',
    lengths: [10],
    leading: ['1'],
    groups: [2, 4, 4],
    international: '+20 10 1234 5678',
    local: '010 1234 5678',
    canonical: '+201012345678',
  },
  {
    code: 'ET',
    calling: '251',
    trunk: '0',
    lengths: [9],
    leading: ['9', '7'],
    groups: [2, 3, 4],
    international: '+251 91 123 4567',
    local: '091 123 4567',
    canonical: '+251911234567',
  },
  {
    code: 'GH',
    calling: '233',
    trunk: '0',
    lengths: [9],
    leading: ['2', '5'],
    groups: [2, 3, 4],
    international: '+233 24 123 4567',
    local: '024 123 4567',
    canonical: '+233241234567',
  },
  {
    code: 'ZA',
    calling: '27',
    trunk: '0',
    lengths: [9],
    leading: ['6', '7', '8'],
    groups: [2, 3, 4],
    international: '+27 82 123 4567',
    local: '082 123 4567',
    canonical: '+27821234567',
  },
  {
    code: 'TZ',
    calling: '255',
    trunk: '0',
    lengths: [9],
    leading: ['6', '7'],
    groups: [3, 3, 3],
    international: '+255 754 123 456',
    local: '0754 123 456',
    canonical: '+255754123456',
  },
  {
    code: 'UG',
    calling: '256',
    trunk: '0',
    lengths: [9],
    leading: ['7'],
    groups: [3, 3, 3],
    international: '+256 772 123 456',
    local: '0772 123456',
    canonical: '+256772123456',
  },
  {
    code: 'SN',
    calling: '221',
    trunk: null,
    lengths: [9],
    leading: ['7'],
    groups: [2, 3, 2, 2],
    international: '+221 77 123 45 67',
    local: '77 123 45 67',
    canonical: '+221771234567',
  },
  {
    code: 'MA',
    calling: '212',
    trunk: '0',
    lengths: [9],
    leading: ['6', '7'],
    groups: [3, 2, 2, 2],
    international: '+212 612 34 56 78',
    local: '0612-34-56-78',
    canonical: '+212612345678',
  },
  {
    code: 'RW',
    calling: '250',
    trunk: '0',
    lengths: [9],
    leading: ['7'],
    groups: [3, 3, 3],
    international: '+250 788 123 456',
    local: '0788 123 456',
    canonical: '+250788123456',
  },
  {
    code: 'CI',
    calling: '225',
    trunk: null,
    lengths: [10],
    leading: ['0'],
    groups: [2, 2, 2, 2, 2],
    international: '+225 07 12 34 56 78',
    local: '07 12 34 56 78',
    canonical: '+2250712345678',
  },
  {
    code: 'CM',
    calling: '237',
    trunk: null,
    lengths: [9],
    leading: ['6'],
    groups: [1, 2, 2, 2, 2],
    international: '+237 6 71 23 45 67',
    local: '671 23 45 67',
    canonical: '+237671234567',
  },
];

const KENYA_FIXTURE: PhoneFixture = {
  code: 'KE',
  calling: '254',
  trunk: '0',
  lengths: [9],
  leading: ['7', '1'],
  groups: [3, 3, 3],
  international: '+254 712 345 678',
  local: '0712 345678',
  canonical: '+254712345678',
};

const NON_WESTERN_ADDRESSES = [
  '١٢ شارع التحرير\nالدقي، الجيزة',
  'ቦሌ ክፍለ ከተማ\nወረዳ 03፣ የቤት ቁጥር 1234\nአዲስ አበባ',
  'Behind the Methodist church, near the big tree\nMadina, Accra',
  'Plot 12, off Allen Avenue\nIkeja, Lagos',
  'P.O. Box 7062\nKampala',
  'Cité Keur Gorgui, Villa 45\nDakar',
  'KG 7 Ave, Kacyiru\nKigali',
  'Mtaa wa Uhuru, Kariakoo\nDar es Salaam',
  'Kraal 3, Ga-Mothapo village\nLimpopo',
  'درب السلطان\nالدار البيضاء',
];

function ruleSetFor(f: PhoneFixture): LocaleRuleSet {
  const parsed = parseLocaleRuleSet({
    phone: {
      rule_id: `${f.code}-PHONE-1`,
      calling_code: f.calling,
      trunk_prefix: f.trunk,
      national_number_lengths: f.lengths,
      leading_digits: f.leading,
      display_groups: f.groups,
      example: f.international,
    },
    address: {
      rule_id: `${f.code}-ADDRESS-1`,
      min_lines: 1,
      max_lines: 6,
      max_line_length: 200,
    },
    name: { rule_id: `${f.code}-NAME-1`, max_length: 1000 },
    label_sets: ['FAMILY_RELATIONSHIP', 'GENDER', 'RELIGION', 'DISABILITY'],
  });
  if (!parsed.ruleSet)
    throw new Error(`fixture ${f.code} invalid: ${parsed.reasons.join(',')}`);
  return parsed.ruleSet;
}

const bytes = (s: string) => Buffer.from(s, 'utf8').toString('hex');

describe('country profiles locale helper (FR-004, FR-005, FR-006, US-11.2)', () => {
  describe('BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex', () => {
    it.each(PHONE_FIXTURES)(
      'FR-004 accepts a valid $code number in international and local form',
      (f) => {
        const rules = ruleSetFor(f);
        const intl = validateContact(rules, 'PHONE', f.international);
        const local = validateContact(rules, 'PHONE', f.local);
        expect(intl).toMatchObject({
          valid: true,
          canonical: f.canonical,
          reasons: [],
        });
        expect(local).toMatchObject({
          valid: true,
          canonical: f.canonical,
          reasons: [],
        });
      },
    );

    it.each(PHONE_FIXTURES)(
      'FR-004 display formatting on a second device never changes the $code canonical identity',
      (f) => {
        const rules = ruleSetFor(f);
        const first = validateContact(rules, 'PHONE', f.international);
        const reformatted = f.international
          .replace(/ /g, '-')
          .replace('-', ' ');
        const second = validateContact(rules, 'PHONE', reformatted);
        expect(second.canonical).toBe(first.canonical);
        expect(first.display).not.toBe(first.canonical);
      },
    );

    it('FR-004 a Kenyan rule set is never applied to a school whose profile is another country', () => {
      const nigeria = ruleSetFor(PHONE_FIXTURES[0]);
      const kenya = ruleSetFor(KENYA_FIXTURE);
      // The Nigerian number is valid under the selected Nigerian profile ...
      expect(
        validateContact(nigeria, 'PHONE', PHONE_FIXTURES[0].international)
          .valid,
      ).toBe(true);
      // ... and would only be refused if Kenyan rules were (wrongly) selected.
      expect(
        validateContact(kenya, 'PHONE', PHONE_FIXTURES[0].international)
          .reasons[0].code,
      ).toBe('PHONE_COUNTRY_NOT_IN_SELECTED_PROFILE');
    });

    it.each(NON_WESTERN_ADDRESSES.map((a, i) => [i, a]))(
      'FR-004 non-Western address shape %i is valid and stored verbatim',
      (_i, address) => {
        const verdict = validateAddress(
          ruleSetFor(PHONE_FIXTURES[0]).address,
          address as string,
        );
        expect(verdict.valid).toBe(true);
        expect(bytes(verdict.canonical as string)).toBe(
          bytes(address as string),
        );
      },
    );

    it('SC-001 the helper source holds no national calling code, trunk or dialling pattern', () => {
      const source = readFileSync(
        join(__dirname, 'country-profiles-locale.helper.ts'),
        'utf8',
      );
      for (const f of [...PHONE_FIXTURES, KENYA_FIXTURE]) {
        expect(source).not.toContain(`'${f.calling}'`);
        expect(source).not.toContain(`+${f.calling}`);
      }
      expect(source).not.toMatch(/\\\+?254|\^\(\?:\\\+?254/);
    });
  });

  describe('BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family', () => {
    it('FR-004 phone error copy is plain language, takes its example from the profile and never echoes the value', () => {
      const ghana = ruleSetFor(PHONE_FIXTURES[3]);
      const verdict = validateContact(ghana, 'PHONE', '12');
      expect(verdict.valid).toBe(false);
      expect(verdict.reasons[0]).toEqual({
        code: 'PHONE_LENGTH',
        rule_id: 'GH-PHONE-1',
        message: phoneNotAcceptedMessage(ghana.phone),
      });
      expect(verdict.reasons[0].message).toContain(
        PHONE_FIXTURES[3].international,
      );
      expect(verdict.reasons[0].message).not.toContain('+254');
      expect(verdict.reasons[0].message).toContain('Nothing was changed.');
      expect(JSON.stringify(verdict.reasons)).not.toContain('"12"');
    });

    it('FR-004 a single-part name and a configurable family label remain valid', () => {
      expect(validateName(null, 'Amara').valid).toBe(true);
      expect(
        validateLabelSet(
          {
            label_set: 'FAMILY_RELATIONSHIP',
            values: [
              'Mother',
              'Grandmother',
              'Uncle (paternal)',
              'Guardian',
              NOT_RECORDED_LABEL,
            ],
            purpose_ref: 'PURPOSE-EMERGENCY-CONTACT',
          },
          null,
        ),
      ).toEqual([]);
    });

    it('FR-004 an empty address is rejected with plain-language copy', () => {
      const verdict = validateAddress(
        ruleSetFor(PHONE_FIXTURES[1]).address,
        '   ',
      );
      expect(verdict.reasons[0]).toMatchObject({
        code: 'ADDRESS_EMPTY',
        rule_id: 'EG-ADDRESS-1',
      });
      expect(verdict.reasons[0].message).not.toMatch(/invalid|wrong|error/i);
    });
  });

  describe('BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip', () => {
    const NAMES = [
      'Amara',
      'Chukwuemeka Obi Okonkwo',
      'محمد بن عبد الله',
      'ኃይለ ሥላሴ',
      'አበበ',
      'Nnamdi Ọ̀kọ̀nkwọ́',
      'Ngũgĩ wa Thiong’o',
      'x'.repeat(1000),
    ];

    it.each(NAMES.map((n) => [n.slice(0, 24), n]))(
      'FR-006 %s is valid and preserved byte-identically',
      (_label, name) => {
        const before = bytes(name as string);
        const verdict = validateName(null, name as string);
        expect(verdict).toEqual({ valid: true, preserved: true, reasons: [] });
        expect(bytes(name as string)).toBe(before);
      },
    );

    it('FR-006 a name in decomposed form is not NFC-normalized by validation', () => {
      const decomposed = 'Ọ̀kọ̀nkwọ́'.normalize('NFD');
      expect(validateName(null, decomposed).valid).toBe(true);
      expect(decomposed).not.toBe(decomposed.normalize('NFC'));
    });

    it('FR-006 only identifiers with a specified normalization contract are normalized', () => {
      expect(normalizeIdentifier('COUNTRY_CODE', ' gh ')).toBe('GH');
      expect(normalizeIdentifier('PHONE_E164', '+233 24-123 4567')).toBe(
        '+233241234567',
      );
      expect(() => normalizeIdentifier('FULL_NAME', 'Amara')).toThrow(
        'No normalization contract',
      );
    });

    it('FR-006 a rule set cannot cap names below 1,000 characters or add a first/last requirement', () => {
      const base = { phone: {}, address: {}, label_sets: [] };
      expect(
        parseLocaleRuleSet({ ...base, name: { rule_id: 'N', max_length: 100 } })
          .reasons,
      ).toContain('NAME_RULES_INVALID');
      expect(
        parseLocaleRuleSet({
          ...base,
          name: { rule_id: 'N', max_length: 1000, require_last_name: true },
        }).reasons,
      ).toContain('NAME_RULES_INVALID');
    });
  });

  describe('BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family', () => {
    it('FR-006 an invalid name is rejected with non-blaming copy and the value is not echoed', () => {
      const verdict = validateName(null, '   ');
      expect(verdict).toMatchObject({ valid: false, preserved: true });
      expect(verdict.reasons[0].message).toBe(
        'Enter the full name as it is written. If there is only one name, that is fine.',
      );
      expect(validateName(null, 'Ama\u0000ra').reasons[0].code).toBe(
        'NAME_CONTROL_CHARACTER',
      );
      expect(validateName(null, 'y'.repeat(1001)).reasons[0].code).toBe(
        'NAME_TOO_LONG',
      );
    });

    it('FR-006 a single-part Ethiopic name beside a non-Western address both stay valid', () => {
      const rules = ruleSetFor(PHONE_FIXTURES[2]);
      expect(validateName(rules.name, 'አበበ').valid).toBe(true);
      expect(
        validateContact(rules, 'ADDRESS', NON_WESTERN_ADDRESSES[1]).valid,
      ).toBe(true);
    });
  });

  describe('BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender', () => {
    it.each(['GENDER', 'RELIGION', 'DISABILITY', 'FAMILY_RELATIONSHIP'])(
      'FR-005 a binary %s set without "not recorded" is rejected',
      (set) => {
        expect(
          validateLabelSet(
            { label_set: set, values: ['A', 'B'], purpose_ref: 'PURPOSE-1' },
            null,
          ),
        ).toContain('LABEL_NOT_RECORDED_MISSING');
      },
    );

    it('FR-005 a label set without a purpose is rejected', () => {
      expect(
        validateLabelSet(
          {
            label_set: 'GENDER',
            values: ['Female', 'Male', NOT_RECORDED_LABEL],
            purpose_ref: '',
          },
          null,
        ),
      ).toContain('LABEL_PURPOSE_REQUIRED');
    });

    it('FR-005 a form cannot require a sensitive label without its approved purpose', () => {
      expect(
        validateLabelFieldRequirement({ label_set: 'GENDER', required: true }),
      ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
      expect(
        validateLabelFieldRequirement({ label_set: 'GENDER', required: false }),
      ).toEqual([]);
      expect(
        validateLabelFieldRequirement({
          label_set: 'RELIGION',
          required: true,
          purpose_ref: 'PURPOSE-DIET',
        }),
      ).toEqual([]);
    });

    it('FR-005 a label set the profile does not offer is rejected', () => {
      expect(
        validateLabelSet(
          {
            label_set: 'RELIGION',
            values: [NOT_RECORDED_LABEL],
            purpose_ref: 'P',
          },
          ['GENDER'],
        ),
      ).toContain('LABEL_SET_NOT_OFFERED_BY_PROFILE');
    });

    it('FR-005 configured labels never become authorization proxies: the capability module reads no label value', () => {
      const source = readFileSync(
        join(
          __dirname,
          '../common/capabilities/country-profiles.capabilities.ts',
        ),
        'utf8',
      );
      const code = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect(code).not.toMatch(
        /tenant_label_sets|label_set|gender|religion|disability|family|country-profiles-locale/i,
      );
    });

    it('FR-005 role labels grant nothing: every capability is deny-by-default (OWNER-GRANT-001)', () => {
      expect(
        Object.values(COUNTRY_PROFILE_CAPABILITIES).length,
      ).toBeGreaterThan(0);
      for (const capability of Object.values(COUNTRY_PROFILE_CAPABILITIES)) {
        expect(
          holdsCountryProfileCapability({
            capability,
            roleRows: [
              { role: 'admin', organization_id: null },
              { role: 'principal', organization_id: 'org-1' },
              { role: 'platform_admin', organization_id: null },
            ],
            organizationId: 'org-1',
          }),
        ).toBe(false);
      }
    });

    it('US-11.2 an approved grant applies only at the granted leaf and never to an unknown capability', () => {
      const grants = [
        {
          capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
          role: 'admin',
          receipt: 'TEST-RECEIPT',
        },
      ] as const;
      const rows = [{ role: 'admin', organization_id: 'org-1' }];
      expect(
        holdsCountryProfileCapability({
          capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
          roleRows: rows,
          organizationId: 'org-1',
          grants,
        }),
      ).toBe(true);
      expect(
        holdsCountryProfileCapability({
          capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
          roleRows: rows,
          organizationId: 'org-2',
          grants,
        }),
      ).toBe(false);
      expect(
        holdsCountryProfileCapability({
          capability: 'settings.anything',
          roleRows: rows,
          organizationId: 'org-1',
          grants,
        }),
      ).toBe(false);
      expect(
        holdsCountryProfileCapability({
          capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
          roleRows: rows,
          organizationId: 'org-1',
          grants: [{ ...grants[0], receipt: ' ' }],
        }),
      ).toBe(false);
    });
  });

  describe('US-11.2 catalogue rule-set and status refusals', () => {
    const upsert = (
      overrides: Partial<CountryProfileUpsertDto> = {},
    ): CountryProfileUpsertDto => ({
      version: 1,
      status: 'EVIDENCED',
      institution_types: ['primary'],
      locales: ['en'],
      scripts: ['Latn'],
      direction: 'LTR',
      timezone_policy: {},
      calendar_policy: {},
      rules: {
        phone: {
          rule_id: 'GH-PHONE-1',
          calling_code: '233',
          trunk_prefix: '0',
          national_number_lengths: [9],
          leading_digits: [],
          display_groups: [2, 3, 4],
          example: '+233 24 123 4567',
        },
        address: {
          rule_id: 'A',
          min_lines: 1,
          max_lines: 6,
          max_line_length: 200,
        },
        name: { rule_id: 'N', max_length: 1000 },
        label_sets: [],
      },
      currencies: ['GHS'],
      device_envelope_ref: `docs/product/evidence/gh-device-v1.md@sha256:${'a'.repeat(64)}`,
      evidence_refs: {
        phone_rules: [
          `docs/product/evidence/gh-research-v1.md@sha256:${'b'.repeat(64)}`,
        ],
      },
      intent_id: '00000000-0000-4000-8000-000000000001',
      ...overrides,
    });

    it('accepts a complete evidenced version', () => {
      expect(catalogueUpsertRefusals('GH', upsert())).toEqual([]);
    });

    it('rejects ENABLED: it is not a catalogue state', () => {
      expect(
        catalogueUpsertRefusals('GH', upsert({ status: 'ENABLED' })),
      ).toContain('STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE');
    });

    it('rejects an evidenced version without evidence refs', () => {
      expect(
        catalogueUpsertRefusals('GH', upsert({ evidence_refs: {} })),
      ).toContain('EVIDENCE_REFS_REQUIRED');
      expect(
        catalogueUpsertRefusals(
          'GH',
          upsert({ evidence_refs: { phone_rules: [] } }),
        ),
      ).toContain('EVIDENCE_REFS_REQUIRED');
    });

    it('rejects rules outside phone/address/name/label_sets', () => {
      expect(
        catalogueUpsertRefusals(
          'GH',
          upsert({ rules: { ...upsert().rules, regex: '^07' } }),
        ),
      ).toContain('RULES_UNKNOWN_KEY');
    });

    it("projects the body onto g1's record shape for validateCountryProfileVersion", () => {
      const record = toValidatorRecord('GH', upsert());
      expect(record).toMatchObject({
        country_code: 'GH',
        status: 'EVIDENCED',
        direction: 'LTR',
        label_sets: { offered: [] },
      });
      expect(record.phone_rules).toMatchObject({ rule_id: 'GH-PHONE-1' });
      expect(record).not.toHaveProperty('rules');
    });

    it('the real g1 validator refuses an EVIDENCED version that lacks evidence for a dependent claim', () => {
      const actual = jest.requireActual(
        '../common/country-profiles/profile-proposal.validator',
      ) as {
        validateCountryProfileVersion: (record: unknown) => {
          valid: boolean;
          reasons: readonly string[];
        };
      };
      const verdict = actual.validateCountryProfileVersion(
        toValidatorRecord('GH', upsert()),
      );
      expect(verdict.valid).toBe(false);
      expect(verdict.reasons).toContain('EVIDENCED_CLAIM_WITHOUT_EVIDENCE');
    });

    it('round-trips the keyset cursor and refuses a forged one', () => {
      expect(decodeCatalogueCursor(encodeCatalogueCursor('GH', 3))).toEqual([
        'GH',
        3,
      ]);
      expect(() => decodeCatalogueCursor('not-a-cursor')).toThrow();
      expect(decodeCatalogueCursor(undefined)).toBeNull();
    });

    it('stableJson ignores key order', () => {
      expect(stableJson({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(
        stableJson({ a: [1, { c: 3, d: 2 }], b: 1 }),
      );
    });
  });
});
