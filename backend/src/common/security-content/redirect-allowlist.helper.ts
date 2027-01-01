/**
 * Feature 79 FR-008 - exact redirect / return-target allowlist matcher.
 *
 * A redirect target is admitted only when its origin EQUALS an approved origin
 * for the surface and its path equals the approved path or sits below it on a
 * segment boundary. Look-alike hosts, userinfo tricks
 * (`https://good.example@evil.example`), protocol-relative and backslash
 * forms, encoded traversal and control characters are refused. Pure: the
 * entries come from the control-plane `redirect_allowlist` table (operator
 * managed) or a test fixture; this module never reads a database.
 */

import { isExplicitDevelopmentOrTest } from '../runtime-environment';

export type RedirectSurface = 'portal' | 'marketing' | 'api' | 'native';

export interface RedirectAllowlistEntry {
  surface: RedirectSurface;
  /** Exact origin, e.g. `https://portal.example.org` (no trailing slash). */
  origin: string;
  /** Exact path or segment prefix, e.g. `/reset-password`. Starts with `/`. */
  pathPrefix: string;
}

export type RedirectRefusal =
  | 'empty'
  | 'control_character'
  | 'backslash'
  | 'protocol_relative'
  | 'not_absolute'
  | 'userinfo'
  | 'path_traversal'
  | 'origin_not_allowed'
  | 'path_not_allowed';

export type RedirectDecision =
  { allowed: true; url: string } | { allowed: false; reason: RedirectRefusal };

const UNSAFE_CHARS = /[\p{Cc} \u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

function hasTraversal(rawPath: string): boolean {
  let decoded = rawPath;
  try {
    // Decode twice so a double-encoded `%252e%252e` is still caught.
    decoded = decodeURIComponent(decodeURIComponent(rawPath));
  } catch {
    return true; // malformed escape: refuse
  }
  return (
    decoded.split('/').some((segment) => segment === '..' || segment === '.') ||
    decoded.includes('\\') ||
    decoded.includes('//')
  );
}

function pathAllowed(pathname: string, prefix: string): boolean {
  if (pathname === prefix) return true;
  const base = prefix.endsWith('/') ? prefix : `${prefix}/`;
  return pathname.startsWith(base);
}

/** Decide one redirect target for a surface against the exact allowlist. */
export function matchRedirectTarget(
  raw: string,
  surface: RedirectSurface,
  entries: readonly RedirectAllowlistEntry[],
): RedirectDecision {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { allowed: false, reason: 'empty' };
  }
  if (UNSAFE_CHARS.test(raw))
    return { allowed: false, reason: 'control_character' };
  if (raw.includes('\\')) return { allowed: false, reason: 'backslash' };
  if (raw.startsWith('//'))
    return { allowed: false, reason: 'protocol_relative' };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { allowed: false, reason: 'not_absolute' };
  }
  if (url.username || url.password)
    return { allowed: false, reason: 'userinfo' };
  // The raw path (before WHATWG normalisation) must not traverse.
  const authorityStart = raw.indexOf('//');
  const pathStart =
    authorityStart < 0 ? -1 : raw.indexOf('/', authorityStart + 2);
  const rawPath =
    pathStart < 0 ? '/' : raw.slice(pathStart).split(/[?#]/)[0] || '/';
  if (hasTraversal(rawPath))
    return { allowed: false, reason: 'path_traversal' };

  const candidates = entries.filter(
    (e) => e.surface === surface && e.origin.toLowerCase() === url.origin,
  );
  if (candidates.length === 0) {
    return { allowed: false, reason: 'origin_not_allowed' };
  }
  if (!candidates.some((e) => pathAllowed(url.pathname, e.pathPrefix))) {
    return { allowed: false, reason: 'path_not_allowed' };
  }
  return { allowed: true, url: url.href };
}

/** An entry is well-formed when it is an exact https origin and a `/` path. */
export function isWellFormedAllowlistEntry(e: RedirectAllowlistEntry): boolean {
  try {
    const u = new URL(e.origin);
    const local =
      isExplicitDevelopmentOrTest() &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    return (
      u.origin === e.origin &&
      // Current WHATWG URL parsers accept `*` in a host, so a wildcard origin
      // would otherwise pass: only a plain DNS name or IPv4 host is exact.
      /^[a-z0-9.-]+$/i.test(u.hostname) &&
      (u.protocol === 'https:' || (local && u.protocol === 'http:')) &&
      e.pathPrefix.startsWith('/') &&
      !e.pathPrefix.includes('*') &&
      !hasTraversal(e.pathPrefix)
    );
  } catch {
    return false;
  }
}
