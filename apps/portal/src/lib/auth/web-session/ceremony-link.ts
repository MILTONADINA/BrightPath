/**
 * INV-SEC-030: the single-use token an emailed link carries. The backend puts
 * it in the URL FRAGMENT (`#token=...`): a fragment is never sent to a server,
 * never reaches a Referer header and is not part of what a proxy or analytics
 * beacon records as the path. This module reads it once, validates its shape,
 * removes it from the address bar and the history entry at once, and keeps it
 * only in memory until the ceremony ends. Invitations also accept the legacy
 * `?token=` query that links sent before the ceremonies carried.
 */
export type CeremonyLinkKind = 'credential' | 'invitation';

/** `keyId.43 base64url characters` (recovery and account-setup links). */
const CREDENTIAL_TOKEN = /^[A-Za-z0-9_-]{1,32}\.[A-Za-z0-9_-]{43}$/;
/** Invitation tokens are 64 hex characters today; the bound is deliberately wider. */
const INVITATION_TOKEN = /^[A-Za-z0-9_-]{16,255}$/;

export const CEREMONY_TOKEN_SHAPES: Readonly<Record<CeremonyLinkKind, RegExp>> = Object.freeze({
  credential: CREDENTIAL_TOKEN,
  invitation: INVITATION_TOKEN,
});

export function isCeremonyToken(kind: CeremonyLinkKind, value: unknown): value is string {
  return typeof value === 'string' && CEREMONY_TOKEN_SHAPES[kind].test(value);
}

interface LocationLike {
  pathname: string;
  search: string;
  hash: string;
}
interface HistoryLike {
  state: unknown;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
}

/**
 * React StrictMode runs initializers twice in development, and the first run
 * has already stripped the address: the token read for this exact path stays
 * available in memory until the ceremony ends or another link replaces it.
 */
let held: { kind: CeremonyLinkKind; path: string; token: string | null } | null = null;

function withoutToken(params: URLSearchParams): string {
  params.delete('token');
  return params.toString();
}

/** The token carried by the current URL, which is removed from it as a side effect. */
export function takeCeremonyToken(
  kind: CeremonyLinkKind,
  location: LocationLike = window.location,
  history: HistoryLike = window.history,
): string | null {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(location.search.replace(/^\?/, ''));
  const fromHash = hash.get('token');
  const fromQuery = kind === 'invitation' ? query.get('token') : null;
  const present = hash.has('token') || query.has('token');

  if (present) {
    // Whatever the shape, the credential-like value leaves the address bar.
    const search = withoutToken(query);
    const fragment = withoutToken(hash);
    history.replaceState(
      history.state,
      '',
      `${location.pathname}${search ? `?${search}` : ''}${fragment ? `#${fragment}` : ''}`,
    );
    const candidate = fromHash ?? fromQuery;
    held = {
      kind,
      path: location.pathname,
      token: isCeremonyToken(kind, candidate) ? candidate : null,
    };
    return held.token;
  }
  return held && held.kind === kind && held.path === location.pathname
    ? held.token
    : null;
}

/** The ceremony ended (or the page left): the spent token is not kept. */
export function releaseCeremonyToken(): void {
  held = null;
}
