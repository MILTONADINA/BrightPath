/**
 * Feature 79 FR-007 - URL / navigation context for the portal.
 *
 * A link href or a window.open target is admitted only when it is:
 * - an absolute `http:` / `https:` / `mailto:` URL without userinfo, or
 * - a same-origin relative path that starts with a single `/`.
 * Everything else fails safely: `javascript:`, `data:`, `vbscript:`, `blob:`,
 * `file:` and every unknown scheme, protocol-relative (`//evil`) and backslash
 * forms, and any control, whitespace or bidi character (browsers silently drop
 * TAB/LF inside a URL, so `java\tscript:` would otherwise slip through).
 * This is a parser decision (WHATWG URL), not a regular-expression rewrite;
 * a refused URL is never "repaired" into a different one.
 */

export const SAFE_URL_POLICY_VERSION = 'f79-safe-url-1';

export type SafeUrlRefusal =
  | 'empty'
  | 'control_character'
  | 'backslash'
  | 'protocol_relative'
  | 'disallowed_scheme'
  | 'relative_not_rooted'
  | 'userinfo'
  | 'cross_origin_relative'
  | 'malformed';

export type SafeUrlDecision =
  | { ok: true; href: string; external: boolean }
  | { ok: false; reason: SafeUrlRefusal };

const ALLOWED_SCHEMES = new Set(['http:', 'https:', 'mailto:']);
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARACTERS = /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060\u2066-\u2069\ufeff]/;
const SCHEME = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

function currentOrigin(): string {
  return typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost';
}

/** Decide one URL for navigation. `origin` defaults to the portal origin. */
export function checkSafeUrl(raw: unknown, origin: string = currentOrigin()): SafeUrlDecision {
  if (typeof raw !== 'string') return { ok: false, reason: 'empty' };
  const value = raw.trim();
  if (value === '') return { ok: false, reason: 'empty' };
  if (UNSAFE_CHARACTERS.test(value)) return { ok: false, reason: 'control_character' };
  if (value.includes('\\')) return { ok: false, reason: 'backslash' };
  if (value.startsWith('//')) return { ok: false, reason: 'protocol_relative' };

  const scheme = SCHEME.exec(value);
  if (!scheme) {
    if (!value.startsWith('/')) return { ok: false, reason: 'relative_not_rooted' };
    let resolved: URL;
    try {
      resolved = new URL(value, origin);
    } catch {
      return { ok: false, reason: 'malformed' };
    }
    if (resolved.origin !== new URL(origin).origin) {
      return { ok: false, reason: 'cross_origin_relative' };
    }
    return { ok: true, href: `${resolved.pathname}${resolved.search}${resolved.hash}`, external: false };
  }

  const protocol = `${scheme[1].toLowerCase()}:`;
  if (!ALLOWED_SCHEMES.has(protocol)) return { ok: false, reason: 'disallowed_scheme' };
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (parsed.username || parsed.password) return { ok: false, reason: 'userinfo' };
  const external = protocol === 'mailto:' || parsed.origin !== new URL(origin).origin;
  return { ok: true, href: parsed.href, external };
}

/** The admitted href, or null when the URL is refused. */
export function safeUrl(raw: unknown, origin?: string): string | null {
  const decision = checkSafeUrl(raw, origin);
  return decision.ok ? decision.href : null;
}

export function isSafeUrl(raw: unknown, origin?: string): boolean {
  return checkSafeUrl(raw, origin).ok;
}

/** `rel` for an anchor: a new tab always gets `noopener noreferrer`. */
export function relFor(target: string | undefined, rel?: string): string | undefined {
  if (target !== '_blank') return rel;
  const tokens = new Set((rel ?? '').split(/\s+/).filter(Boolean));
  tokens.add('noopener');
  tokens.add('noreferrer');
  return Array.from(tokens).join(' ');
}

/**
 * Open a validated URL in a new tab without giving it a handle on the portal
 * window. Returns false (and opens nothing) when the URL is refused.
 */
export function openSafeUrl(raw: unknown): boolean {
  const href = safeUrl(raw);
  if (!href) return false;
  window.open(href, '_blank', 'noopener,noreferrer');
  return true;
}
