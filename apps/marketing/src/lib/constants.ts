const DEFAULT_PORTAL_URL = 'https://bright-path-ten.vercel.app';
const DEFAULT_API_ORIGIN = 'https://brightpath-backend-delta.vercel.app';

export function normalizePortalUrl(configuredUrl?: string): string {
  const rawUrl = configuredUrl?.trim() || DEFAULT_PORTAL_URL;
  let parsed: URL;

  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(
      'NEXT_PUBLIC_PORTAL_URL must be an absolute HTTP(S) portal URL.',
    );
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(
      'NEXT_PUBLIC_PORTAL_URL must use the http or https protocol.',
    );
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      'NEXT_PUBLIC_PORTAL_URL must not contain credentials, query parameters, or a fragment.',
    );
  }

  const path = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${path}`;
}

export const PORTAL_URL = normalizePortalUrl(
  process.env.NEXT_PUBLIC_PORTAL_URL,
);
export const PORTAL_ORIGIN = new URL(PORTAL_URL).origin;

/**
 * Marketing owns one public API contract: NEXT_PUBLIC_API_URL identifies the
 * backend origin or its /api/v1 base. Normalize both forms so callers never
 * append /api/v1 twice. Unexpected paths fail the build instead of shipping a
 * contact form that can only return an error.
 */
export function normalizeApiBaseUrl(configuredUrl?: string): string {
  const rawUrl = configuredUrl?.trim() || DEFAULT_API_ORIGIN;
  let parsed: URL;

  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(
      'NEXT_PUBLIC_API_URL must be an absolute HTTP(S) backend URL.',
    );
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(
      'NEXT_PUBLIC_API_URL must use the http or https protocol.',
    );
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      'NEXT_PUBLIC_API_URL must not contain credentials, query parameters, or a fragment.',
    );
  }

  const path = parsed.pathname.replace(/\/+$/, '');
  if (path && path !== '/api/v1') {
    throw new Error(
      'NEXT_PUBLIC_API_URL path must be empty or exactly /api/v1.',
    );
  }

  return `${parsed.origin}/api/v1`;
}

export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.NEXT_PUBLIC_API_URL,
);
export const API_ORIGIN = new URL(API_BASE_URL).origin;
