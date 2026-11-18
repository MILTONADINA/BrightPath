/**
 * FR-004 (`BP-LOCALE-CONTACT-001`, `BP-LOCALE-CONTACT-AC-001`,
 * `BP-LOCALE-CONTACT-AC-002`) and spec contradiction C3.
 *
 * `PATCH /settings/tenants` accepts a free-form `settings` object. The feature
 * spec (API Requirements) says it MUST NOT accept country-specific regular
 * expressions: phone, address and name rules are selected only by the exact,
 * versioned country profile (`country_profile_versions.rules`), never by a
 * tenant-typed pattern. A Kenyan (or any national) pattern placed in free-form
 * settings could otherwise reject a valid non-Kenyan number, or a single-part
 * name, outside any reviewed rule set.
 *
 * The check is a pure function plus a class-validator decorator. It rejects:
 *  - a key path that combines a contact term (phone, address, postal, name,
 *    contact, ...) with a rule term (regex, pattern, mask, format, rule,
 *    validation, ...), at any nesting level, e.g. `phone_regex`,
 *    `validation.phone`, `contact.address.pattern`, `name_rules`;
 *  - any string value shaped like a regular expression, under any key;
 *  - an object nested deeper, or with more entries, than the check inspects
 *    (deny by default: what is not inspected is not accepted).
 *
 * Plain contact VALUES (a school phone number or address as data) are not
 * patterns and are accepted: storing data is not installing a rule.
 */
import { registerDecorator, ValidationOptions } from 'class-validator';

export const TENANT_SETTINGS_PATTERN_RULES = [
  'SETTINGS_CONTACT_RULE_KEY',
  'SETTINGS_REGEX_VALUE',
  'SETTINGS_TOO_DEEP',
  'SETTINGS_TOO_LARGE',
  'SETTINGS_NOT_AN_OBJECT',
] as const;
export type TenantSettingsPatternRule =
  (typeof TENANT_SETTINGS_PATTERN_RULES)[number];

export interface TenantSettingsPatternViolation {
  /** Dotted key path inside `settings` (array members as `[i]`). */
  readonly path: string;
  readonly rule: TenantSettingsPatternRule;
}

/** Nesting levels inspected below `settings`; deeper is refused. */
export const MAX_SETTINGS_DEPTH = 8;
/** Total keys plus array members inspected; more is refused. */
export const MAX_SETTINGS_ENTRIES = 2000;

const CONTACT_TERMS: ReadonlySet<string> = new Set([
  'phone',
  'phones',
  'msisdn',
  'mobile',
  'tel',
  'telephone',
  'dial',
  'address',
  'addresses',
  'postal',
  'postcode',
  'zip',
  'zipcode',
  'name',
  'names',
  'surname',
  'contact',
  'contacts',
]);

const RULE_TERMS: ReadonlySet<string> = new Set([
  'regex',
  'regexp',
  'regexes',
  'pattern',
  'patterns',
  'mask',
  'masks',
  'format',
  'formats',
  'rule',
  'rules',
  'validation',
  'validations',
  'validator',
  'validators',
  'validate',
]);

/** Unseparated forms such as `phoneregex` or `addresspattern`. */
const COMPACT_CONTACT_RULE =
  /(phone|msisdn|mobile|telephone|address|postal|postcode|zipcode|surname|name)(regexp?|pattern|mask|format|rules?|validation|validator)/;
const COMPACT_RULE_CONTACT =
  /(regexp?|pattern|mask|format|rules?|validation|validator)(phone|msisdn|mobile|telephone|address|postal|postcode|zipcode|surname|name)/;

/** Splits `phoneRegex`, `phone_regex`, `phone-regex` and `phone.regex`. */
export function keyTokens(key: string): readonly string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

interface KeyTerms {
  readonly contact: boolean;
  readonly rule: boolean;
  readonly compact: boolean;
}

function classifyKey(key: string): KeyTerms {
  const tokens = keyTokens(key);
  const compactForm = key.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return {
    contact: tokens.some((token) => CONTACT_TERMS.has(token)),
    rule: tokens.some((token) => RULE_TERMS.has(token)),
    compact:
      COMPACT_CONTACT_RULE.test(compactForm) ||
      COMPACT_RULE_CONTACT.test(compactForm),
  };
}

/** Regex anchors: leading `^` / `/^`, trailing `$` / `$/flags`. */
const REGEX_ANCHORED = /^\/?\^|\$\/[a-z]*$|\$$/;
const ALNUM_RANGE = /[0-9A-Za-z]-[0-9A-Za-z]/;

/**
 * A bracket class holding a range such as [0-9] or [A-Z]: some `[`, then an
 * alphanumeric `x-y` before the first `]` after it. Same accept/reject set as
 * `/\[[^\]]*[0-9A-Za-z]-[0-9A-Za-z][^\]]*\]/`, which backtracks in quadratic
 * or cubic time on a long value with no `]` (SEC-F3, CWE-1333). Each `[` ... `]`
 * segment is tested once, from its earliest `[`, so the scan is linear.
 */
export function hasBracketRange(value: string): boolean {
  let open = value.indexOf('[');
  while (open !== -1) {
    const close = value.indexOf(']', open + 1);
    if (close === -1) return false;
    if (ALNUM_RANGE.test(value.slice(open + 1, close))) return true;
    open = value.indexOf('[', close + 1);
  }
  return false;
}

interface ValueToken {
  test(value: string): boolean;
}

/**
 * Regex metasyntax that ordinary prose and data do not contain. Every entry
 * runs on attacker-supplied strings, so each must match in linear time: no two
 * adjacent or nested unbounded quantifiers over overlapping characters.
 */
const REGEX_TOKENS: readonly ValueToken[] = Object.freeze([
  /\\[dDsSwWbB]/, // class escapes
  /\\\+/, // escaped plus, typical of dial prefixes
  { test: hasBracketRange }, // ranges such as [0-9] or [A-Z]
  /\(\?[:=!<]/, // non-capturing / look-around groups
  /[\])]\{\d+(?:,\d*)?\}/, // quantifier after a class or group
  /\\[dDsSwW]\{\d+(?:,\d*)?\}/, // quantifier after an escape
  /[\])][+*]/, // greedy quantifier after a class or group
  /\|\(?\\?\+?\d/, // alternation of dial prefixes, e.g. (\+254|0)
]);

/**
 * True when `value` reads as a regular expression: anchored with at least one
 * metasyntax token, or carrying two or more distinct metasyntax tokens.
 */
export function isRegexShapedValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 3) return false;
  const tokenCount = REGEX_TOKENS.filter((token) => token.test(trimmed)).length;
  if (tokenCount >= 2) return true;
  return tokenCount >= 1 && REGEX_ANCHORED.test(trimmed);
}

interface ScanState {
  entries: number;
  readonly violations: TenantSettingsPatternViolation[];
}

function joinPath(parent: string, key: string): string {
  return parent.length === 0 ? key : `${parent}.${key}`;
}

function scanValue(
  value: unknown,
  path: string,
  depth: number,
  ancestor: { contact: boolean; rule: boolean },
  state: ScanState,
): void {
  if (state.violations.some((v) => v.rule === 'SETTINGS_TOO_LARGE')) return;
  if (typeof value === 'string') {
    if (isRegexShapedValue(value)) {
      state.violations.push({ path, rule: 'SETTINGS_REGEX_VALUE' });
    }
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (depth > MAX_SETTINGS_DEPTH) {
    state.violations.push({ path, rule: 'SETTINGS_TOO_DEEP' });
    return;
  }
  const children: ReadonlyArray<readonly [string, unknown, boolean]> =
    Array.isArray(value)
      ? value.map((item, index) => [`[${index}]`, item, false] as const)
      : Object.entries(value as Record<string, unknown>).map(
          ([key, item]) => [key, item, true] as const,
        );
  for (const [key, item, isKey] of children) {
    state.entries += 1;
    if (state.entries > MAX_SETTINGS_ENTRIES) {
      state.violations.push({ path, rule: 'SETTINGS_TOO_LARGE' });
      return;
    }
    const childPath = isKey ? joinPath(path, key) : `${path}${key}`;
    let next = ancestor;
    if (isKey) {
      const terms = classifyKey(key);
      next = {
        contact: ancestor.contact || terms.contact,
        rule: ancestor.rule || terms.rule,
      };
      if (terms.compact || (next.contact && next.rule)) {
        // A contact rule set does not belong in free-form settings at all;
        // nothing below it is inspected further.
        state.violations.push({
          path: childPath,
          rule: 'SETTINGS_CONTACT_RULE_KEY',
        });
        continue;
      }
    }
    scanValue(item, childPath, depth + 1, next, state);
  }
}

/**
 * Lists every reason `settings` may not be stored as free-form tenant
 * settings. An empty list means the value carries no contact rule set and no
 * regular expression. `undefined` (field omitted) is the caller's concern.
 */
export function findNationalPatternViolations(
  settings: unknown,
): readonly TenantSettingsPatternViolation[] {
  if (
    settings === null ||
    typeof settings !== 'object' ||
    Array.isArray(settings)
  ) {
    return Object.freeze([
      { path: '', rule: 'SETTINGS_NOT_AN_OBJECT' } as const,
    ]);
  }
  const state: ScanState = { entries: 0, violations: [] };
  scanValue(settings, '', 1, { contact: false, rule: false }, state);
  return Object.freeze([...state.violations]);
}

/** Plain-language message; lists at most five rule/path pairs. */
export function describeNationalPatternViolations(
  violations: readonly TenantSettingsPatternViolation[],
): string {
  const listed = violations
    .slice(0, 5)
    .map((v) => (v.path ? `${v.rule} at ${v.path}` : v.rule))
    .join('; ');
  return (
    'settings cannot hold phone, address or name rules or regular ' +
    'expressions; these come from the selected country profile' +
    (listed ? ` (${listed})` : '')
  );
}

/**
 * class-validator constraint: the decorated free-form object carries no
 * country-specific contact rule key and no regular-expression value.
 */
export function NoNationalContactPattern(options?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'noNationalContactPattern',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown) =>
          findNationalPatternViolations(value).length === 0,
        defaultMessage: (args) =>
          describeNationalPatternViolations(
            findNationalPatternViolations(args?.value),
          ),
      },
    });
  };
}
