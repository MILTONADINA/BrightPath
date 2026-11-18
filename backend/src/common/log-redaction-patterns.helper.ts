/**
 * Additional log/error-report redaction patterns (feature 08 FR-008,
 * INV-SEC-005, INV-SEC-056, LB-26). Pure functions, no I/O.
 *
 * `log-redaction.util.ts` composes these with its email, bearer, JWT, URL
 * secret and phone rules so that logs and error reports, not only signals,
 * carry no raw IP address, user agent, card number, credential or
 * learner/payment value. Every replacement is a fixed placeholder; nothing of
 * the original value (not even a prefix) is kept, except the phone mask that
 * INV-SEC-005 defines (last four digits).
 */

import { isIPv6 } from 'node:net';

export const REDACTED = '[redacted]';

/** `Authorization: Basic <base64>` credentials. */
const BASIC_CREDENTIAL = /\bBasic\s+[A-Za-z0-9+/]{8,}={0,2}/g;

const IPV4_OCTET = String.raw`(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)`;
const IPV4_ADDRESS = new RegExp(
  String.raw`(?<![\d.])${IPV4_OCTET}(?:\.${IPV4_OCTET}){3}(?![\d.]*\d)`,
  'g',
);
/** Candidate IPv6 tokens; each is confirmed with `net.isIPv6`. */
const IPV6_CANDIDATE =
  /(?<![\w:])[0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{0,4}){2,7}(?:%[\w.]+)?(?![\w:])/g;

/**
 * User-agent strings: a known client product token with a numeric version
 * (so a `node_modules/axios/...` stack path is not touched) followed by any
 * run of `product/version` tokens, parenthesised comments or `Mobile`.
 */
const UA_PRODUCT = String.raw`[A-Za-z][\w.+-]*\/[\w.+-]+`;
const UA_START = String.raw`\b(?:Mozilla|Dalvik|okhttp|Dart|curl|Wget|PostmanRuntime|python-requests|axios|node-fetch|Opera|CFNetwork|BrightPath[\w-]*)\/\d[\w.+-]*`;
const USER_AGENT = new RegExp(
  String.raw`${UA_START}(?:\s*\([^()]*\)|\s+${UA_PRODUCT}|\s+Mobile\b)*`,
  'g',
);

/** 13 to 19 digit runs, optionally grouped by spaces or dashes. */
const PAN_CANDIDATE = /(?<![\d.])\d(?:[ -]?\d){12,18}(?![\d.]*\d)/g;

/** Case-insensitive literal without the `i` flag (keeps [A-Z] meaningful). */
function caseless(word: string): string {
  return word.replace(/[a-z]/g, (c) => `[${c}${c.toUpperCase()}]`);
}

/**
 * Field names whose value is never logged, as word parts. Parts may be joined
 * by `_`, `-`, a space or nothing (`student_name`, `studentName`, `student
 * name`). `authorization` is deliberately absent: the bearer/basic rules keep
 * its scheme readable.
 */
const SENSITIVE_TEXT_KEYS: readonly (readonly string[])[] = [
  ['password'],
  ['passwd'],
  ['passcode'],
  ['secret'],
  ['client', 'secret'],
  ['api', 'key'],
  ['token'],
  ['access', 'token'],
  ['refresh', 'token'],
  ['id', 'token'],
  ['set', 'cookie'],
  ['cookie'],
  ['ip'],
  ['ip', 'address'],
  ['client', 'ip'],
  ['remote', 'addr'],
  ['x', 'forwarded', 'for'],
  ['x', 'real', 'ip'],
  ['user', 'agent'],
  ['learner', 'name'],
  ['student', 'name'],
  ['pupil', 'name'],
  ['guardian', 'name'],
  ['parent', 'name'],
  ['first', 'name'],
  ['last', 'name'],
  ['full', 'name'],
  ['admission', 'number'],
  ['admission', 'no'],
  ['adm', 'no'],
  ['account', 'number'],
  ['account', 'no'],
  ['card', 'number'],
  ['pan'],
  ['cvv'],
  ['cvc'],
  ['pin'],
  ['otp'],
  ['msisdn'],
  ['phone'],
  ['phone', 'number'],
  ['email'],
];

const TEXT_KEY_ALTERNATION = SENSITIVE_TEXT_KEYS.map((parts) =>
  parts.map(caseless).join('[_\\s-]?'),
)
  // Longest first so `phone_number` wins over `phone`.
  .sort((a, b) => b.length - a.length)
  .join('|');

/**
 * `key=value`, `key: value` and JSON `"key":"value"` pairs. An unquoted value
 * is one token plus following Capitalised words (a multi-word name).
 */
const SENSITIVE_KEY_VALUE = new RegExp(
  String.raw`(["']?)\b(${TEXT_KEY_ALTERNATION})\b\1(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;&"'}\]]+(?:\s+[A-Z][A-Za-z'-]+)*)`,
  'g',
);

/** Normalised (lower-case, alphanumeric only) structured keys never logged. */
const SENSITIVE_OBJECT_KEYS: ReadonlySet<string> = new Set([
  ...SENSITIVE_TEXT_KEYS.map((parts) => parts.join('')),
  'authorization',
  'proxyauthorization',
  'xapikey',
  'useragentstring',
  'ua',
  'ipaddr',
  'remoteaddress',
  'cardholdername',
]);

const SENSITIVE_OBJECT_KEY_SUFFIXES: readonly string[] = [
  'password',
  'token',
  'secret',
  'cookie',
  'useragent',
  'authorization',
  'apikey',
  'cardnumber',
  'accountnumber',
  'admissionnumber',
  'ipaddress',
];

/** True when a structured field's value must be replaced wholesale. */
export function isSensitiveLogKey(key: string): boolean {
  const normalised = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normalised.length === 0) return false;
  if (SENSITIVE_OBJECT_KEYS.has(normalised)) return true;
  return SENSITIVE_OBJECT_KEY_SUFFIXES.some((suffix) =>
    normalised.endsWith(suffix),
  );
}

/** Luhn checksum over the digits of a candidate card number. */
export function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = digits.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) return false;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return digits.length > 0 && sum % 10 === 0;
}

export function scrubBasicCredentials(text: string): string {
  return text.replace(BASIC_CREDENTIAL, 'Basic [redacted]');
}

export function scrubUserAgents(text: string): string {
  return text.replace(USER_AGENT, '[redacted-ua]');
}

export function scrubIpAddresses(text: string): string {
  return text
    .replace(IPV4_ADDRESS, '[redacted-ip]')
    .replace(IPV6_CANDIDATE, (match) =>
      isIPv6(match.split('%')[0]) ? '[redacted-ip]' : match,
    );
}

export function scrubCardNumbers(text: string): string {
  return text.replace(PAN_CANDIDATE, (match) =>
    passesLuhn(match.replace(/\D/g, '')) ? '[redacted-pan]' : match,
  );
}

/** Replaces the value of a sensitive `key=value` pair unless already redacted. */
export function scrubSensitiveKeyValues(text: string): string {
  return text.replace(
    SENSITIVE_KEY_VALUE,
    (match: string, quote: string, key: string, sep: string, value: string) => {
      const bare = value.replace(/^["']/, '');
      if (bare.toLowerCase().startsWith('[redacted')) return match;
      const valueQuote = /^["']/.test(value) ? value[0] : '';
      return `${quote}${key}${quote}${sep}${valueQuote}${REDACTED}${valueQuote}`;
    },
  );
}
