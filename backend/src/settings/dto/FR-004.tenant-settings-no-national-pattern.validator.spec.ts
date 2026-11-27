/**
 * FR-004 (BP-LOCALE-CONTACT-001) pure-function behaviour of the free-form
 * settings guard: no national phone/address/name rule and no regular
 * expression can be installed through PATCH /settings/tenants `settings`.
 */
import {
  MAX_SETTINGS_ENTRIES,
  describeNationalPatternViolations,
  findNationalPatternViolations,
  isRegexShapedValue,
  keyTokens,
} from './tenant-settings-no-national-pattern.validator';

const rulesOf = (settings: unknown) =>
  findNationalPatternViolations(settings).map((v) => `${v.rule}@${v.path}`);

describe('FR-004 tenant settings carry no national contact pattern', () => {
  it('splits camelCase, snake_case, kebab-case and dotted keys', () => {
    expect(keyTokens('phoneRegex')).toEqual(['phone', 'regex']);
    expect(keyTokens('address_rules')).toEqual(['address', 'rules']);
    expect(keyTokens('postal-code.pattern')).toEqual([
      'postal',
      'code',
      'pattern',
    ]);
  });

  it.each([
    ['^(?:\\+254|0)7\\d{8}$'],
    ['/^\\+234[789]\\d{9}$/'],
    ['^0[1-9]\\d{8}$'],
    ['\\d{5}(-\\d{4})?'],
    ['^[A-Za-z]+\\s[A-Za-z]+$'],
  ])('treats %s as a regular expression', (value) => {
    expect(isRegexShapedValue(value)).toBe(true);
  });

  it.each([
    ['+254 712 345 678'],
    ['+20 2 2792 0000'],
    ['P.O. Box 1234, Kampala'],
    ['DD/MM/YYYY'],
    ['Africa/Nairobi'],
    ['Term {1} report (draft)'],
    ['Pay $'],
    ['ኃይለ ማርያም'],
  ])('treats %s as plain data', (value) => {
    expect(isRegexShapedValue(value)).toBe(false);
  });

  it('flags contact rule keys at the first key that combines both terms', () => {
    expect(rulesOf({ phone_regex: 'x' })).toEqual([
      'SETTINGS_CONTACT_RULE_KEY@phone_regex',
    ]);
    expect(rulesOf({ validation: { mobile: 'x' } })).toEqual([
      'SETTINGS_CONTACT_RULE_KEY@validation.mobile',
    ]);
    expect(rulesOf({ contact: { address: { format: '{a}' } } })).toEqual([
      'SETTINGS_CONTACT_RULE_KEY@contact.address.format',
    ]);
    expect(rulesOf({ msisdnpattern: 'x' })).toEqual([
      'SETTINGS_CONTACT_RULE_KEY@msisdnpattern',
    ]);
  });

  it('flags regex values under any key, including inside arrays', () => {
    expect(rulesOf({ misc: ['ok', '^\\d{10}$'] })).toEqual([
      'SETTINGS_REGEX_VALUE@misc[1]',
    ]);
  });

  it('accepts ordinary settings unchanged', () => {
    expect(
      rulesOf({
        language: 'fr',
        date_format: 'DD/MM/YYYY',
        sms_enabled: true,
        require_consent: false,
        school_phone: '+233 30 266 0000',
        display_name: 'Amina',
        nested: { list: [1, 2, null, 'x'] },
      }),
    ).toEqual([]);
  });

  it('refuses non-object, too-deep and too-large settings (deny by default)', () => {
    expect(rulesOf(null)).toEqual(['SETTINGS_NOT_AN_OBJECT@']);
    expect(rulesOf(['x'])).toEqual(['SETTINGS_NOT_AN_OBJECT@']);
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 10; i += 1) deep = { d: deep };
    expect(rulesOf(deep).some((r) => r.startsWith('SETTINGS_TOO_DEEP@'))).toBe(
      true,
    );
    const wide = Object.fromEntries(
      Array.from({ length: MAX_SETTINGS_ENTRIES + 1 }, (_, i) => [`k${i}`, i]),
    );
    expect(rulesOf(wide)).toEqual(['SETTINGS_TOO_LARGE@']);
  });

  it('describes violations in plain language, listing at most five', () => {
    const many = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [`phone_rule_${i}`, 'x']),
    );
    const message = describeNationalPatternViolations(
      findNationalPatternViolations(many),
    );
    expect(message).toMatch(
      /^settings cannot hold phone, address or name rules/,
    );
    expect(message.match(/SETTINGS_CONTACT_RULE_KEY/g)).toHaveLength(5);
  });
});
