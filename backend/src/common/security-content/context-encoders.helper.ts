/**
 * Feature 79 FR-007 / US-79.2 - one reviewed handler per output context.
 *
 * "Encode everything" and a single regular expression are not substitutes
 * (FR-007): each context below has its own rule, and every unsupported form
 * (javascript:/data:/vbscript: navigation, unknown schemes, protocol-relative
 * or backslash URLs, CSS outside the closed value grammar, control characters
 * in a header value) is REFUSED rather than repaired. Pure: no I/O.
 *
 * Spec: features/feature-79-security-content-headers.md (FR-007, Edge Cases).
 */
import { escapeHtml } from '../escape-html';
import { neutralizeSpreadsheetValue } from '../../export/spreadsheet-injection.util';

/** Bumped whenever any handler below changes behaviour (ContextEncoder.version). */
export const CONTEXT_ENCODER_VERSION = 'f79-context-encoders-1';

export type OutputContext =
  | 'html_text'
  | 'html_attribute'
  | 'url'
  | 'css'
  | 'csv'
  | 'redirect'
  | 'deep_link'
  | 'header';

export type EncodeResult =
  | { ok: true; value: string }
  | { ok: false; reason: EncodeRefusal };

export type EncodeRefusal =
  | 'control_character'
  | 'disallowed_scheme'
  | 'protocol_relative'
  | 'backslash'
  | 'userinfo'
  | 'malformed'
  | 'css_value_not_allowed'
  | 'empty'
  | 'context_requires_allowlist';

// C0 controls, DEL and the C1 range. TAB is a C0 control too.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
// Bidi overrides/isolates and zero-width marks used to disguise URLs.
const BIDI_CONTROLS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/** HTML text node: the five-character escape (framework-equivalent). */
export function encodeHtmlText(value: string): EncodeResult {
  return { ok: true, value: escapeHtml(value) };
}

/** Quoted HTML attribute value: also neutralises backtick and `=`. */
export function encodeHtmlAttribute(value: string): EncodeResult {
  return {
    ok: true,
    value: escapeHtml(value).replace(/`/g, '&#96;').replace(/=/g, '&#61;'),
  };
}

/**
 * URL used for navigation or a link href. Absolute URLs must use an allowed
 * scheme (default https: and mailto:); relative URLs must be a single-slash
 * absolute path. Anything else fails safely.
 */
export function validateNavigationUrl(
  raw: string,
  allowedSchemes: readonly string[] = ['https:', 'mailto:'],
): EncodeResult {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, reason: 'empty' };
  }
  if (CONTROL_CHARS.test(raw) || BIDI_CONTROLS.test(raw) || /\s/.test(raw)) {
    return { ok: false, reason: 'control_character' };
  }
  if (raw.includes('\\')) return { ok: false, reason: 'backslash' };
  if (raw.startsWith('//')) return { ok: false, reason: 'protocol_relative' };
  const scheme = SCHEME.exec(raw);
  if (!scheme) {
    // Relative: only "/path" forms; "path" or "?q" resolve against the page.
    return raw.startsWith('/')
      ? { ok: true, value: raw }
      : { ok: false, reason: 'malformed' };
  }
  const protocol = `${scheme[1].toLowerCase()}:`;
  if (!allowedSchemes.includes(protocol)) {
    return { ok: false, reason: 'disallowed_scheme' };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'userinfo' };
  }
  return { ok: true, value: parsed.href };
}

/**
 * CSS value context: a closed value grammar (hex colour or a lowercase keyword)
 * instead of escaping, because CSS escaping cannot make `expression()`,
 * `url()` or `@import` safe.
 */
export function validateCssValue(raw: string): EncodeResult {
  if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^[a-z]+(-[a-z]+)*$/.test(raw)) {
    return { ok: true, value: raw };
  }
  return { ok: false, reason: 'css_value_not_allowed' };
}

/** CSV cell: formula neutralisation (shared util) then RFC 4180 quoting. */
export function encodeCsvCell(value: string): EncodeResult {
  const neutral = String(neutralizeSpreadsheetValue(value));
  return { ok: true, value: `"${neutral.replace(/"/g, '""')}"` };
}

/**
 * HTTP header value: CR/LF and every other control (TAB included) are refused,
 * never stripped, so a response-splitting attempt cannot be "repaired" into
 * a different but still attacker-chosen value.
 */
export function validateHeaderValue(raw: string): EncodeResult {
  if (typeof raw !== 'string') return { ok: false, reason: 'malformed' };
  if (CONTROL_CHARS.test(raw)) return { ok: false, reason: 'control_character' };
  return { ok: true, value: raw };
}

/**
 * Content-Disposition for a download: always `attachment`, with an ASCII
 * fallback and an RFC 5987 UTF-8 name so a display name in any script is kept
 * without letting quotes, separators or controls into the header.
 */
export function attachmentDisposition(displayName: string): string {
  const normalized = (displayName || 'file')
    .normalize('NFC')
    .replace(new RegExp(CONTROL_CHARS.source, 'g'), '')
    .replace(new RegExp(BIDI_CONTROLS.source, 'g'), '')
    .replace(/[\\/]/g, '_');
  const ascii = normalized.replace(/[^\x20-\x7e]/g, '_').replace(/["%;]/g, '_');
  const utf8 = encodeURIComponent(normalized).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii || 'file'}"; filename*=UTF-8''${utf8}`;
}

/**
 * Deep link: only an explicitly approved custom scheme set. No deep-link
 * scheme is approved in the spec yet, so the default allowlist is EMPTY and
 * every deep link fails safely until one is registered.
 */
export function validateDeepLink(
  raw: string,
  allowedSchemes: readonly string[] = [],
): EncodeResult {
  if (allowedSchemes.length === 0) {
    return { ok: false, reason: 'context_requires_allowlist' };
  }
  return validateNavigationUrl(raw, allowedSchemes);
}

export interface ContextEncoder {
  context: OutputContext;
  version: string;
  encode: (value: string) => EncodeResult;
}

const ENCODERS: Readonly<Record<OutputContext, (v: string) => EncodeResult>> = {
  html_text: encodeHtmlText,
  html_attribute: encodeHtmlAttribute,
  url: (v) => validateNavigationUrl(v),
  css: validateCssValue,
  csv: encodeCsvCell,
  header: validateHeaderValue,
  deep_link: (v) => validateDeepLink(v),
  // A redirect needs the exact origin+path allowlist (redirect-allowlist
  // helper); the selector refuses rather than falling back to URL validation.
  redirect: () => ({ ok: false, reason: 'context_requires_allowlist' }),
};

/** Context-encoder selector: unknown contexts throw (no default encoder). */
export function selectContextEncoder(context: OutputContext): ContextEncoder {
  const encode = Object.prototype.hasOwnProperty.call(ENCODERS, context)
    ? ENCODERS[context]
    : undefined;
  if (!encode) throw new Error(`No reviewed encoder for context "${context}"`);
  return { context, version: CONTEXT_ENCODER_VERSION, encode };
}
