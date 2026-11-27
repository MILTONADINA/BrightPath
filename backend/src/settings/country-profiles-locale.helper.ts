/**
 * Feature 11 — locale rule sets and validators (FR-004, FR-005, FR-006; US-11.2).
 *
 * Pure: no I/O, no clock, no Prisma. Every national convention comes from the
 * caller's selected profile version (`rules` jsonb of country_profile_versions).
 * This file contains NO national phone or address pattern: digits, lengths,
 * prefixes and examples are all data from the rule set (SC-001 static check).
 *
 * Reasons enumerate the failing rule id and a plain-language message; they
 * never echo the submitted value (Observability: "rule id, never the value").
 */

export const CONTACT_KINDS = ['PHONE', 'ADDRESS'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const LABEL_SET_KINDS = [
  'FAMILY_RELATIONSHIP',
  'GENDER',
  'RELIGION',
  'DISABILITY',
] as const;
export type LabelSetKind = (typeof LABEL_SET_KINDS)[number];

/** Always-available option for a sensitive label set (Edge Cases: "not recorded"). */
export const NOT_RECORDED_LABEL = 'NOT_RECORDED';

export interface PhoneRuleSet {
  readonly rule_id: string;
  /** ITU calling code digits without '+', e.g. data such as "234". */
  readonly calling_code: string;
  /** National trunk prefix digits, or null when the country has none. */
  readonly trunk_prefix: string | null;
  /** Permitted digit counts of the national significant number. */
  readonly national_number_lengths: readonly number[];
  /** Optional permitted leading digits of the national significant number. */
  readonly leading_digits: readonly string[];
  /** Display grouping of the national significant number, e.g. [3, 3, 4]. */
  readonly display_groups: readonly number[];
  /** Example rendered into the error copy (UX Content, phone row). */
  readonly example: string;
}

export interface AddressRuleSet {
  readonly rule_id: string;
  readonly min_lines: number;
  readonly max_lines: number;
  readonly max_line_length: number;
}

export interface NameRuleSet {
  readonly rule_id: string;
  readonly max_length: number;
}

export interface LocaleRuleSet {
  readonly phone: PhoneRuleSet;
  readonly address: AddressRuleSet;
  readonly name: NameRuleSet;
  /** Label sets the profile offers; values are configured per tenant. */
  readonly label_sets: readonly LabelSetKind[];
}

export type RuleSetRefusal =
  | 'RULES_NOT_AN_OBJECT'
  | 'RULES_UNKNOWN_KEY'
  | 'PHONE_RULES_INVALID'
  | 'ADDRESS_RULES_INVALID'
  | 'NAME_RULES_INVALID'
  | 'LABEL_SETS_INVALID';

export interface LocaleReason {
  readonly code: string;
  readonly rule_id: string;
  readonly message: string;
}

/** FR-006 / O-11-1: no full_name cap below 1,000 characters. */
const NAME_LENGTH_FLOOR = 1000;
const RULE_KEYS = new Set(['phone', 'address', 'name', 'label_sets']);
const DIGITS = /^\d+$/;
/** Separators a device may add for display; never part of identity. */
const DISPLAY_SEPARATORS = /[\s\-.() ‐-―]/g;
/** C0/C1 control characters other than line breaks (addresses keep \n). */
const CONTROL_CHARS = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/u;
const CONTROL_CHARS_WITH_NEWLINE = /[\u0000-\u001F\u007F-\u009F]/u;
const LETTER_OR_MARK = /[\p{L}\p{M}]/u;

function obj(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function positiveInts(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((n) => Number.isInteger(n) && n > 0 && n <= 20)
  );
}

function parsePhone(value: unknown): PhoneRuleSet | null {
  const r = obj(value);
  if (!r || !nonEmpty(r.rule_id) || !nonEmpty(r.example)) return null;
  const callingCode = r.calling_code;
  if (typeof callingCode !== 'string' || !DIGITS.test(callingCode)) return null;
  if (callingCode.length > 3 || callingCode.startsWith('0')) return null;
  const trunk = r.trunk_prefix ?? null;
  if (trunk !== null && (typeof trunk !== 'string' || !DIGITS.test(trunk)))
    return null;
  if (!positiveInts(r.national_number_lengths)) return null;
  if (!positiveInts(r.display_groups)) return null;
  const leading = r.leading_digits ?? [];
  if (
    !Array.isArray(leading) ||
    !leading.every((d) => typeof d === 'string' && DIGITS.test(d))
  ) {
    return null;
  }
  // E.164: calling code + national significant number is at most 15 digits.
  if (r.national_number_lengths.some((n) => n + callingCode.length > 15))
    return null;
  return Object.freeze({
    rule_id: r.rule_id,
    calling_code: callingCode,
    trunk_prefix: trunk,
    national_number_lengths: Object.freeze([...r.national_number_lengths]),
    leading_digits: Object.freeze([...(leading as string[])]),
    display_groups: Object.freeze([...r.display_groups]),
    example: r.example,
  });
}

function parseAddress(value: unknown): AddressRuleSet | null {
  const r = obj(value);
  if (!r || !nonEmpty(r.rule_id)) return null;
  const { min_lines, max_lines, max_line_length } = r;
  if (!Number.isInteger(min_lines) || (min_lines as number) < 1) return null;
  if (
    !Number.isInteger(max_lines) ||
    (max_lines as number) < (min_lines as number)
  )
    return null;
  if (!Number.isInteger(max_line_length) || (max_line_length as number) < 1)
    return null;
  return Object.freeze({
    rule_id: r.rule_id,
    min_lines: min_lines as number,
    max_lines: max_lines as number,
    max_line_length: max_line_length as number,
  });
}

function parseName(value: unknown): NameRuleSet | null {
  const r = obj(value);
  if (!r || !nonEmpty(r.rule_id)) return null;
  // A rule set may never cap a name below the full_name floor, and may never
  // carry a first/last-name requirement or folding flag: only these two keys.
  if (Object.keys(r).some((k) => k !== 'rule_id' && k !== 'max_length'))
    return null;
  if (
    !Number.isInteger(r.max_length) ||
    (r.max_length as number) < NAME_LENGTH_FLOOR
  )
    return null;
  return Object.freeze({
    rule_id: r.rule_id,
    max_length: r.max_length as number,
  });
}

function parseLabelSets(value: unknown): LabelSetKind[] | null {
  if (!Array.isArray(value)) return null;
  if (
    !value.every((v) =>
      (LABEL_SET_KINDS as readonly string[]).includes(v as string),
    )
  ) {
    return null;
  }
  return [...new Set(value as LabelSetKind[])];
}

export interface RuleSetParse {
  readonly ruleSet: LocaleRuleSet | null;
  readonly reasons: readonly RuleSetRefusal[];
}

/** Validates the `rules` extension (BP-JSON-EXTENSION-BOUNDARY-AC-001). */
export function parseLocaleRuleSet(rules: unknown): RuleSetParse {
  const r = obj(rules);
  if (!r) return { ruleSet: null, reasons: ['RULES_NOT_AN_OBJECT'] };
  const reasons: RuleSetRefusal[] = [];
  if (Object.keys(r).some((k) => !RULE_KEYS.has(k)))
    reasons.push('RULES_UNKNOWN_KEY');
  const phone = parsePhone(r.phone);
  const address = parseAddress(r.address);
  const name = parseName(r.name);
  const labelSets = parseLabelSets(r.label_sets ?? []);
  if (!phone) reasons.push('PHONE_RULES_INVALID');
  if (!address) reasons.push('ADDRESS_RULES_INVALID');
  if (!name) reasons.push('NAME_RULES_INVALID');
  if (!labelSets) reasons.push('LABEL_SETS_INVALID');
  if (reasons.length > 0 || !phone || !address || !name || !labelSets) {
    return { ruleSet: null, reasons: Object.freeze(reasons) };
  }
  return {
    ruleSet: Object.freeze({
      phone,
      address,
      name,
      label_sets: Object.freeze(labelSets),
    }),
    reasons: Object.freeze([]),
  };
}

export interface ContactVerdict {
  readonly valid: boolean;
  /** Canonical identity (E.164 for phone, entered text for address). */
  readonly canonical: string | null;
  /** Derived rendering only; never stored as identity. */
  readonly display: string | null;
  readonly reasons: readonly LocaleReason[];
}

/** UX Content row "Phone not accepted"; the example comes from the rule set. */
export function phoneNotAcceptedMessage(rules: PhoneRuleSet): string {
  return (
    'We could not read this phone number. Enter it with its country code ' +
    `(for example ${rules.example}) or as a local number. Nothing was changed.`
  );
}

function phoneReject(rules: PhoneRuleSet, code: string): ContactVerdict {
  return Object.freeze({
    valid: false,
    canonical: null,
    display: null,
    reasons: Object.freeze([
      Object.freeze({
        code,
        rule_id: rules.rule_id,
        message: phoneNotAcceptedMessage(rules),
      }),
    ]),
  });
}

export function formatPhoneDisplay(rules: PhoneRuleSet, nsn: string): string {
  const parts: string[] = [];
  let index = 0;
  for (const size of rules.display_groups) {
    if (index >= nsn.length) break;
    parts.push(nsn.slice(index, index + size));
    index += size;
  }
  if (index < nsn.length) parts.push(nsn.slice(index));
  return `+${rules.calling_code} ${parts.join(' ')}`;
}

/**
 * FR-004: validates a phone number against the selected profile's rule set.
 * International form must carry the profile's own calling code; a different
 * calling code is reported as not covered by the selected profile (O-11-3:
 * release 1 collects no international numbers) — never as a malformed number.
 */
export function validatePhone(
  rules: PhoneRuleSet,
  raw: string,
): ContactVerdict {
  const compact = raw.trim().replace(DISPLAY_SEPARATORS, '');
  let digits: string;
  // Only '+' marks international form: dialling prefixes such as "00" differ by
  // country and are therefore not assumed here.
  if (compact.startsWith('+')) {
    const international = compact.slice(1);
    if (!DIGITS.test(international))
      return phoneReject(rules, 'PHONE_NOT_DIGITS');
    if (!international.startsWith(rules.calling_code)) {
      return phoneReject(rules, 'PHONE_COUNTRY_NOT_IN_SELECTED_PROFILE');
    }
    digits = international.slice(rules.calling_code.length);
  } else {
    if (!DIGITS.test(compact)) return phoneReject(rules, 'PHONE_NOT_DIGITS');
    digits =
      rules.trunk_prefix && compact.startsWith(rules.trunk_prefix)
        ? compact.slice(rules.trunk_prefix.length)
        : compact;
  }
  if (!rules.national_number_lengths.includes(digits.length)) {
    return phoneReject(rules, 'PHONE_LENGTH');
  }
  if (
    rules.leading_digits.length > 0 &&
    !rules.leading_digits.some((prefix) => digits.startsWith(prefix))
  ) {
    return phoneReject(rules, 'PHONE_LEADING_DIGITS');
  }
  return Object.freeze({
    valid: true,
    canonical: `+${rules.calling_code}${digits}`,
    display: formatPhoneDisplay(rules, digits),
    reasons: Object.freeze([]),
  });
}

function addressReject(
  rules: AddressRuleSet,
  code: string,
  message: string,
): ContactVerdict {
  return Object.freeze({
    valid: false,
    canonical: null,
    display: null,
    reasons: Object.freeze([
      Object.freeze({ code, rule_id: rules.rule_id, message }),
    ]),
  });
}

/**
 * FR-004: free-text address lines in any script. No street number, postcode or
 * Western ordering is assumed. The canonical value is the entered text verbatim.
 */
export function validateAddress(
  rules: AddressRuleSet,
  raw: string,
): ContactVerdict {
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (CONTROL_CHARS.test(raw.replace(/\r?\n/g, ''))) {
    return addressReject(
      rules,
      'ADDRESS_CONTROL_CHARACTER',
      'This address contains a hidden character we cannot store. Retype it and try again. Nothing was changed.',
    );
  }
  if (lines.length < rules.min_lines) {
    return addressReject(
      rules,
      'ADDRESS_EMPTY',
      'Enter the address as you would write it. Nothing was changed.',
    );
  }
  if (lines.length > rules.max_lines) {
    return addressReject(
      rules,
      'ADDRESS_TOO_MANY_LINES',
      `Use at most ${rules.max_lines} lines for the address. Nothing was changed.`,
    );
  }
  if (lines.some((line) => [...line].length > rules.max_line_length)) {
    return addressReject(
      rules,
      'ADDRESS_LINE_TOO_LONG',
      `Each address line can be up to ${rules.max_line_length} characters. Nothing was changed.`,
    );
  }
  return Object.freeze({
    valid: true,
    canonical: raw,
    display: lines.map((line) => line.trim()).join(', '),
    reasons: Object.freeze([]),
  });
}

export function validateContact(
  ruleSet: LocaleRuleSet,
  kind: ContactKind,
  raw: string,
): ContactVerdict {
  return kind === 'PHONE'
    ? validatePhone(ruleSet.phone, raw)
    : validateAddress(ruleSet.address, raw);
}

export interface NameVerdict {
  readonly valid: boolean;
  /** Always true: the stored name is exactly what was entered (FR-006). */
  readonly preserved: true;
  readonly reasons: readonly LocaleReason[];
}

/**
 * FR-006: a name is one Unicode string. No first/last split, no case change,
 * no ASCII folding and no Unicode normalization is applied — names have no
 * specified normalization contract. Single-part, Arabic and Ethiopic names
 * are valid.
 */
export function validateName(
  rules: NameRuleSet | null,
  raw: string,
): NameVerdict {
  const ruleId = rules?.rule_id ?? 'BP-LOCALE-NAMES-001';
  const maxLength = Math.max(
    rules?.max_length ?? NAME_LENGTH_FLOOR,
    NAME_LENGTH_FLOOR,
  );
  const reasons: LocaleReason[] = [];
  if (raw.trim().length === 0 || !LETTER_OR_MARK.test(raw)) {
    reasons.push({
      code: 'NAME_EMPTY',
      rule_id: ruleId,
      message:
        'Enter the full name as it is written. If there is only one name, that is fine.',
    });
  } else if ([...raw].length > maxLength) {
    reasons.push({
      code: 'NAME_TOO_LONG',
      rule_id: ruleId,
      message: `A name can be up to ${maxLength} characters. Nothing was changed.`,
    });
  } else if (CONTROL_CHARS_WITH_NEWLINE.test(raw)) {
    reasons.push({
      code: 'NAME_CONTROL_CHARACTER',
      rule_id: ruleId,
      message:
        'This name contains a hidden character we cannot store. Retype it and try again. Nothing was changed.',
    });
  }
  return Object.freeze({
    valid: reasons.length === 0,
    preserved: true,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Identifiers WITH a specified normalization contract. Anything not listed
 * here (names, addresses, labels) is never normalized (FR-006).
 */
export const NORMALIZATION_CONTRACTS = Object.freeze({
  /** ISO 3166-1 alpha-2: upper-case ASCII. */
  COUNTRY_CODE: (value: string): string => value.trim().toUpperCase(),
  /** E.164: '+' followed by digits, separators removed. */
  PHONE_E164: (value: string): string =>
    value.trim().replace(DISPLAY_SEPARATORS, ''),
} as const);

export type NormalizedIdentifier = keyof typeof NORMALIZATION_CONTRACTS;

export function normalizeIdentifier(kind: string, value: string): string {
  const contract = (
    NORMALIZATION_CONTRACTS as Record<string, (v: string) => string>
  )[kind];
  if (!contract) {
    throw new Error(`No normalization contract is specified for ${kind}`);
  }
  return contract(value);
}

export type LabelSetRefusal =
  | 'LABEL_SET_UNKNOWN'
  | 'LABEL_SET_NOT_OFFERED_BY_PROFILE'
  | 'LABEL_PURPOSE_REQUIRED'
  | 'LABEL_VALUES_EMPTY'
  | 'LABEL_VALUES_INVALID'
  | 'LABEL_VALUES_DUPLICATE'
  | 'LABEL_NOT_RECORDED_MISSING'
  | 'LABEL_REQUIRED_WITHOUT_PURPOSE';

export const LABEL_PURPOSE_REQUIRED_MESSAGE =
  'Say why this information is needed. If there is no reason, leave it out.';

export interface LabelSetInput {
  readonly label_set: string;
  readonly values: readonly unknown[];
  readonly purpose_ref?: string | null;
}

/**
 * FR-005: a label set is purpose-bound and configurable. Every sensitive set
 * keeps a "not recorded" option, so no configuration can force a binary
 * family, religion, gender or disability answer.
 */
export function validateLabelSet(
  input: LabelSetInput,
  offered: readonly LabelSetKind[] | null,
): readonly LabelSetRefusal[] {
  const reasons: LabelSetRefusal[] = [];
  if (!(LABEL_SET_KINDS as readonly string[]).includes(input.label_set)) {
    reasons.push('LABEL_SET_UNKNOWN');
  } else if (offered && !offered.includes(input.label_set as LabelSetKind)) {
    reasons.push('LABEL_SET_NOT_OFFERED_BY_PROFILE');
  }
  if (!nonEmpty(input.purpose_ref)) reasons.push('LABEL_PURPOSE_REQUIRED');
  if (input.values.length === 0) {
    reasons.push('LABEL_VALUES_EMPTY');
  } else if (
    !input.values.every((v) => nonEmpty(v) && [...(v as string)].length <= 100)
  ) {
    reasons.push('LABEL_VALUES_INVALID');
  } else {
    const values = input.values as string[];
    if (new Set(values).size !== values.length)
      reasons.push('LABEL_VALUES_DUPLICATE');
    if (!values.includes(NOT_RECORDED_LABEL))
      reasons.push('LABEL_NOT_RECORDED_MISSING');
  }
  return Object.freeze(reasons);
}

/** A form field that uses a label set. */
export interface LabelFieldRequirement {
  readonly label_set: string;
  readonly required: boolean;
  readonly purpose_ref?: string | null;
}

/**
 * FR-005 configuration-time check: a form may make a sensitive label required
 * only when the field names its purpose. Without one the configuration is
 * rejected; the field may still be offered as optional.
 */
export function validateLabelFieldRequirement(
  field: LabelFieldRequirement,
): readonly LabelSetRefusal[] {
  if (!(LABEL_SET_KINDS as readonly string[]).includes(field.label_set)) {
    return Object.freeze(['LABEL_SET_UNKNOWN']);
  }
  if (field.required && !nonEmpty(field.purpose_ref)) {
    return Object.freeze(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
  }
  return Object.freeze([]);
}
