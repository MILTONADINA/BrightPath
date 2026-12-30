import {
  formatPhoneDisplay,
  normalizeIdentifier,
  NOT_RECORDED_LABEL,
  parseLocaleRuleSet,
  validateAddress,
  validateContact,
  validateLabelFieldRequirement,
  validateLabelSet,
  validateName,
  validatePhone,
  type AddressRuleSet,
  type LocaleRuleSet,
  type PhoneRuleSet,
} from './country-profiles-locale.helper';

const phoneRules = {
  rule_id: 'PH-1',
  calling_code: '234',
  trunk_prefix: '0',
  national_number_lengths: [10],
  leading_digits: ['80', '70'],
  display_groups: [3, 3, 4],
  example: '+234 803 123 4567',
};
const addressRules = {
  rule_id: 'AD-1',
  min_lines: 1,
  max_lines: 3,
  max_line_length: 10,
};
const nameRules = { rule_id: 'NM-1', max_length: 1000 };
const validRules = {
  phone: phoneRules,
  address: addressRules,
  name: nameRules,
  label_sets: ['GENDER', 'GENDER'],
};

describe('parseLocaleRuleSet', () => {
  it('parses a valid rule set into frozen data and dedupes label sets', () => {
    const out = parseLocaleRuleSet(validRules);
    expect(out.reasons).toEqual([]);
    expect(out.ruleSet?.label_sets).toEqual(['GENDER']);
    expect(out.ruleSet?.phone.trunk_prefix).toBe('0');
    expect(Object.isFrozen(out.ruleSet)).toBe(true);
    expect(
      parseLocaleRuleSet({ ...validRules, label_sets: undefined }).ruleSet
        ?.label_sets,
    ).toEqual([]);
    expect(
      parseLocaleRuleSet({
        ...validRules,
        phone: {
          ...phoneRules,
          trunk_prefix: undefined,
          leading_digits: undefined,
        },
      }).ruleSet?.phone,
    ).toMatchObject({ trunk_prefix: null, leading_digits: [] });
  });

  it('refuses non-objects and unknown keys', () => {
    expect(parseLocaleRuleSet(null)).toEqual({
      ruleSet: null,
      reasons: ['RULES_NOT_AN_OBJECT'],
    });
    expect(parseLocaleRuleSet([])).toEqual({
      ruleSet: null,
      reasons: ['RULES_NOT_AN_OBJECT'],
    });
    expect(parseLocaleRuleSet({ ...validRules, extra: 1 }).reasons).toEqual([
      'RULES_UNKNOWN_KEY',
    ]);
  });

  it.each([
    ['phone not object', { phone: null }],
    ['phone missing rule id', { phone: { ...phoneRules, rule_id: ' ' } }],
    [
      'calling code not digits',
      { phone: { ...phoneRules, calling_code: '+234' } },
    ],
    [
      'calling code too long',
      { phone: { ...phoneRules, calling_code: '2345' } },
    ],
    [
      'calling code leading zero',
      { phone: { ...phoneRules, calling_code: '023' } },
    ],
    ['trunk not digits', { phone: { ...phoneRules, trunk_prefix: 'x' } }],
    ['trunk not string', { phone: { ...phoneRules, trunk_prefix: 0 } }],
    [
      'lengths empty',
      { phone: { ...phoneRules, national_number_lengths: [] } },
    ],
    [
      'lengths over 20',
      { phone: { ...phoneRules, national_number_lengths: [21] } },
    ],
    ['groups invalid', { phone: { ...phoneRules, display_groups: [0] } }],
    ['leading not array', { phone: { ...phoneRules, leading_digits: '80' } }],
    ['leading not digits', { phone: { ...phoneRules, leading_digits: ['a'] } }],
    [
      'E.164 overflow',
      { phone: { ...phoneRules, national_number_lengths: [13] } },
    ],
  ])('refuses invalid phone rules: %s', (_n, patch) => {
    expect(parseLocaleRuleSet({ ...validRules, ...patch }).reasons).toEqual([
      'PHONE_RULES_INVALID',
    ]);
  });

  it.each([
    ['not object', 5],
    ['no rule id', { ...addressRules, rule_id: '' }],
    ['min_lines 0', { ...addressRules, min_lines: 0 }],
    ['max below min', { ...addressRules, max_lines: 0 }],
    ['line length 0', { ...addressRules, max_line_length: 0 }],
  ])('refuses invalid address rules: %s', (_n, address) => {
    expect(parseLocaleRuleSet({ ...validRules, address }).reasons).toEqual([
      'ADDRESS_RULES_INVALID',
    ]);
  });

  it.each([
    ['not object', null],
    ['no rule id', { rule_id: '', max_length: 1000 }],
    [
      'extra key (first/last split)',
      { ...nameRules, first_name_required: true },
    ],
    ['cap below floor', { ...nameRules, max_length: 999 }],
    ['non-integer cap', { ...nameRules, max_length: 1000.5 }],
  ])('refuses invalid name rules: %s', (_n, name) => {
    expect(parseLocaleRuleSet({ ...validRules, name }).reasons).toEqual([
      'NAME_RULES_INVALID',
    ]);
  });

  it('refuses invalid label sets and accumulates reasons', () => {
    expect(
      parseLocaleRuleSet({ ...validRules, label_sets: 'GENDER' }).reasons,
    ).toEqual(['LABEL_SETS_INVALID']);
    expect(
      parseLocaleRuleSet({ ...validRules, label_sets: ['NOPE'] }).reasons,
    ).toEqual(['LABEL_SETS_INVALID']);
    expect(parseLocaleRuleSet({ x: 1 }).reasons).toEqual([
      'RULES_UNKNOWN_KEY',
      'PHONE_RULES_INVALID',
      'ADDRESS_RULES_INVALID',
      'NAME_RULES_INVALID',
    ]);
  });
});

describe('validatePhone', () => {
  const rules = parseLocaleRuleSet(validRules).ruleSet!.phone as PhoneRuleSet;
  const code = (raw: string) => validatePhone(rules, raw).reasons[0]?.code;

  it('accepts local (trunk) and international forms with display separators', () => {
    for (const raw of [
      '0803 123 4567',
      '8031234567',
      '+234 (803) 123-4567',
      ' +2348031234567 ',
    ]) {
      expect(validatePhone(rules, raw)).toMatchObject({
        valid: true,
        canonical: '+2348031234567',
        display: '+234 803 123 4567',
        reasons: [],
      });
    }
  });

  it('rejects by rule id without echoing the value', () => {
    const verdict = validatePhone(rules, '+2348031234x');
    expect(verdict.valid).toBe(false);
    expect(verdict.canonical).toBeNull();
    expect(verdict.reasons[0]).toMatchObject({
      code: 'PHONE_NOT_DIGITS',
      rule_id: 'PH-1',
    });
    expect(verdict.reasons[0].message).toContain('+234 803 123 4567');
    expect(JSON.stringify(verdict)).not.toContain('8031234x');
    expect(code('abc')).toBe('PHONE_NOT_DIGITS');
    expect(code('+14155552671')).toBe('PHONE_COUNTRY_NOT_IN_SELECTED_PROFILE');
    expect(code('0803123')).toBe('PHONE_LENGTH');
    expect(code('9031234567')).toBe('PHONE_LEADING_DIGITS');
  });

  it('skips the trunk strip when the rule set has no trunk prefix and leading digits', () => {
    const open = {
      ...rules,
      trunk_prefix: null,
      leading_digits: [],
    } as PhoneRuleSet;
    expect(validatePhone(open, '9031234567').canonical).toBe('+2349031234567');
  });

  it('formatPhoneDisplay groups and appends any remainder', () => {
    expect(formatPhoneDisplay(rules, '80312345678')).toBe(
      '+234 803 123 4567 8',
    );
    expect(formatPhoneDisplay(rules, '803')).toBe('+234 803');
  });
});

describe('validateAddress and validateContact', () => {
  const rules = addressRules as AddressRuleSet;
  const code = (raw: string) => validateAddress(rules, raw).reasons[0]?.code;

  it('accepts multi-line text in any script, canonical verbatim', () => {
    expect(validateAddress(rules, ' 12 Rue\r\n\nአዲስ አበባ ')).toMatchObject({
      valid: true,
      canonical: ' 12 Rue\r\n\nአዲስ አበባ ',
      display: '12 Rue, አዲስ አበባ',
    });
  });

  it('rejects control chars, empty, too many and too long lines', () => {
    expect(code('a\u0007b')).toBe('ADDRESS_CONTROL_CHARACTER');
    expect(code('  \n ')).toBe('ADDRESS_EMPTY');
    expect(code('a\nb\nc\nd')).toBe('ADDRESS_TOO_MANY_LINES');
    expect(validateAddress(rules, 'a\nb\nc\nd').reasons[0].message).toContain(
      'at most 3 lines',
    );
    expect(code('x'.repeat(11))).toBe('ADDRESS_LINE_TOO_LONG');
    expect(validateAddress(rules, 'x'.repeat(10)).valid).toBe(true);
  });

  it('validateContact dispatches by kind', () => {
    const ruleSet = parseLocaleRuleSet(validRules).ruleSet as LocaleRuleSet;
    expect(validateContact(ruleSet, 'PHONE', '+2348031234567').canonical).toBe(
      '+2348031234567',
    );
    expect(validateContact(ruleSet, 'ADDRESS', 'Main St').canonical).toBe(
      'Main St',
    );
  });
});

describe('validateName', () => {
  it('preserves single-part and non-Latin names exactly', () => {
    for (const n of ['Madonna', 'محمد', 'አበበ ቢቂላ', 'Ñandú  ']) {
      expect(validateName(nameRules, n)).toMatchObject({
        valid: true,
        preserved: true,
        reasons: [],
      });
    }
  });
  it('rejects empty, letterless, too long and control-character names', () => {
    expect(validateName(null, '   ').reasons[0]).toMatchObject({
      code: 'NAME_EMPTY',
      rule_id: 'BP-LOCALE-NAMES-001',
    });
    expect(validateName(nameRules, '1234').reasons[0].code).toBe('NAME_EMPTY');
    expect(
      validateName({ rule_id: 'x', max_length: 1000 }, 'a'.repeat(1001))
        .reasons[0].code,
    ).toBe('NAME_TOO_LONG');
    expect(
      validateName({ rule_id: 'x', max_length: 5 }, 'a'.repeat(1000)).valid,
    ).toBe(true); // floor 1000
    expect(validateName(nameRules, 'Ann\nBob').reasons[0].code).toBe(
      'NAME_CONTROL_CHARACTER',
    );
  });
});

describe('normalizeIdentifier', () => {
  it('applies only the specified contracts', () => {
    expect(normalizeIdentifier('COUNTRY_CODE', ' ng ')).toBe('NG');
    expect(normalizeIdentifier('PHONE_E164', ' +234 803-123.4567 ')).toBe(
      '+2348031234567',
    );
    expect(() => normalizeIdentifier('NAME', 'x')).toThrow(
      'No normalization contract is specified for NAME',
    );
  });
});

describe('validateLabelSet', () => {
  const base = {
    label_set: 'GENDER',
    values: ['F', 'M', NOT_RECORDED_LABEL],
    purpose_ref: 'P-1',
  };
  it('accepts a purpose-bound set with a not-recorded option', () => {
    expect(validateLabelSet(base, null)).toEqual([]);
    expect(validateLabelSet(base, ['GENDER'])).toEqual([]);
  });
  it('refuses unknown or unoffered sets and missing purpose', () => {
    expect(validateLabelSet({ ...base, label_set: 'EYES' }, null)).toEqual([
      'LABEL_SET_UNKNOWN',
    ]);
    expect(validateLabelSet(base, ['RELIGION'])).toEqual([
      'LABEL_SET_NOT_OFFERED_BY_PROFILE',
    ]);
    expect(validateLabelSet({ ...base, purpose_ref: ' ' }, null)).toEqual([
      'LABEL_PURPOSE_REQUIRED',
    ]);
  });
  it('refuses empty, invalid, duplicate and forced-binary values', () => {
    expect(validateLabelSet({ ...base, values: [] }, null)).toEqual([
      'LABEL_VALUES_EMPTY',
    ]);
    expect(validateLabelSet({ ...base, values: ['a', ''] }, null)).toEqual([
      'LABEL_VALUES_INVALID',
    ]);
    expect(
      validateLabelSet({ ...base, values: ['a'.repeat(101)] }, null),
    ).toEqual(['LABEL_VALUES_INVALID']);
    expect(
      validateLabelSet(
        { ...base, values: [NOT_RECORDED_LABEL, 'a', 'a'] },
        null,
      ),
    ).toEqual(['LABEL_VALUES_DUPLICATE']);
    expect(validateLabelSet({ ...base, values: ['F', 'M'] }, null)).toEqual([
      'LABEL_NOT_RECORDED_MISSING',
    ]);
  });
});

describe('validateLabelFieldRequirement', () => {
  it('requires a purpose only for required sensitive fields', () => {
    expect(
      validateLabelFieldRequirement({ label_set: 'EYES', required: false }),
    ).toEqual(['LABEL_SET_UNKNOWN']);
    expect(
      validateLabelFieldRequirement({ label_set: 'GENDER', required: true }),
    ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
    expect(
      validateLabelFieldRequirement({
        label_set: 'GENDER',
        required: true,
        purpose_ref: 'P',
      }),
    ).toEqual([]);
    expect(
      validateLabelFieldRequirement({ label_set: 'GENDER', required: false }),
    ).toEqual([]);
  });
});

describe('control and separator character sets (no-control-regex rewrite)', () => {
  // The original sets, stated as code-point predicates: Cc is C0 + DEL + C1.
  const cc = (c: number) => c <= 0x1f || (c >= 0x7f && c <= 0x9f);
  const sweep = (
    flagged: (ch: string) => boolean,
    expected: (c: number) => boolean,
  ) => {
    const wrong: number[] = [];
    for (let c = 0; c <= 0x3000; c += 1) {
      if (flagged(String.fromCharCode(c)) !== expected(c)) wrong.push(c);
    }
    return wrong;
  };

  it('an address refuses every control character except the line feed', () => {
    const rules = addressRules as AddressRuleSet;
    expect(
      sweep(
        (ch) =>
          validateAddress(rules, `Ab${ch}c`).reasons[0]?.code ===
          'ADDRESS_CONTROL_CHARACTER',
        (c) => cc(c) && c !== 0x0a,
      ),
    ).toEqual([]);
  });

  it('a name refuses every control character, line feed included', () => {
    expect(
      sweep(
        (ch) =>
          validateName(nameRules, `Ab${ch}c`).reasons[0]?.code ===
          'NAME_CONTROL_CHARACTER',
        cc,
      ),
    ).toEqual([]);
  });

  it('E.164 normalisation drops whitespace, - . ( ), NBSP and U+2010..U+2015', () => {
    expect(
      sweep(
        (ch) => normalizeIdentifier('PHONE_E164', `1${ch}2`) === '12',
        (c) =>
          /\s/.test(String.fromCharCode(c)) ||
          [0x2d, 0x2e, 0x28, 0x29, 0xa0].includes(c) ||
          (c >= 0x2010 && c <= 0x2015),
      ),
    ).toEqual([]);
  });
});
