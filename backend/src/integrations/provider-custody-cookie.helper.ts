import { randomBytes } from 'crypto';
import type { Response } from 'express';
import { OAUTH_BROWSER_COOKIE } from './provider-custody.helper';
import { OAUTH_START_TTL_MS } from './provider-custody-oauth-policy.helper';

/** Scoped to the OAuth routes so no other route ever receives it. */
const COOKIE_PATH = '/api/v1/integrations/oauth';

/**
 * Read one cookie from a raw Cookie header without a parser dependency.
 * Returns '' when absent so the OAuth browser-binding check refuses.
 */
export function readCookie(header: string | undefined, name: string): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

/** FR-001: bind the ceremony to this browser with an HttpOnly cookie. */
export function issueBrowserBinding(res: Response): string {
  const binding = randomBytes(32).toString('base64url');
  res.cookie(OAUTH_BROWSER_COOKIE, binding, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: COOKIE_PATH,
    maxAge: OAUTH_START_TTL_MS,
  });
  return binding;
}

/** FR-002: read and clear the browser binding (single use). */
export function takeBrowserBinding(
  header: string | string[] | undefined,
  res: Response,
): string {
  const binding = readCookie(
    Array.isArray(header) ? header.join(';') : header,
    OAUTH_BROWSER_COOKIE,
  );
  res.clearCookie(OAUTH_BROWSER_COOKIE, { path: COOKIE_PATH });
  return binding;
}
