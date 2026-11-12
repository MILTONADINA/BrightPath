/**
 * Feature 51 FR-007 / US-51.2 / SC-004: credential-canary sweep of browser state.
 *
 * Seeded fake credentials (canaries) must not appear in localStorage,
 * sessionStorage, script-visible cookies, IndexedDB, Cache Storage entries,
 * service-worker registrations or URLs. Findings carry the canary LABEL and
 * location only, never the value, so a failing sweep cannot itself leak.
 */

export interface CredentialCanary {
  label: string;
  value: string;
}

export interface CacheEntrySnapshot {
  cache: string;
  url: string;
  body: string;
}

export interface IndexedDbSnapshot {
  database: string;
  /** Object store name -> JSON text of its records. */
  stores: Record<string, string>;
}

export interface BrowserStateSnapshot {
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
  /** `document.cookie`: HttpOnly cookies are invisible here by design. */
  cookies: string;
  indexedDb: IndexedDbSnapshot[];
  cacheEntries: CacheEntrySnapshot[];
  serviceWorkerScripts: string[];
  urls: string[];
}

export type CanarySurface =
  | 'localStorage'
  | 'sessionStorage'
  | 'cookies'
  | 'indexedDb'
  | 'cacheStorage'
  | 'serviceWorker'
  | 'url';

export interface CanaryFinding {
  surface: CanarySurface;
  /** Storage key, cache url, database/store or URL index; never a value. */
  location: string;
  canary: string;
}

export const emptyBrowserState = (): BrowserStateSnapshot => ({
  localStorage: {},
  sessionStorage: {},
  cookies: '',
  indexedDb: [],
  cacheEntries: [],
  serviceWorkerScripts: [],
  urls: [],
});

/** Raw, percent-encoded and base64 spellings of one canary value. */
function spellings(value: string): string[] {
  const forms = new Set<string>([value, encodeURIComponent(value)]);
  try {
    forms.add(btoa(value));
  } catch {
    // Non-latin1 canary: the raw and encoded forms still apply.
  }
  return [...forms].filter((form) => form.length > 0);
}

function matches(text: string, canaries: readonly CredentialCanary[]): string[] {
  return canaries
    .filter((canary) => spellings(canary.value).some((form) => text.includes(form)))
    .map((canary) => canary.label);
}

export function sweepBrowserStateForCanaries(
  state: BrowserStateSnapshot,
  canaries: readonly CredentialCanary[],
): CanaryFinding[] {
  const findings: CanaryFinding[] = [];
  const scan = (surface: CanarySurface, location: string, text: string) => {
    // Keys are scanned with their values: a secret can be used as a key.
    for (const canary of matches(`${location}\n${text}`, canaries)) {
      findings.push({ surface, location, canary });
    }
  };
  for (const [key, value] of Object.entries(state.localStorage)) {
    scan('localStorage', key, value);
  }
  for (const [key, value] of Object.entries(state.sessionStorage)) {
    scan('sessionStorage', key, value);
  }
  scan('cookies', 'document.cookie', state.cookies);
  for (const db of state.indexedDb) {
    for (const [store, records] of Object.entries(db.stores)) {
      scan('indexedDb', `${db.database}/${store}`, records);
    }
  }
  for (const entry of state.cacheEntries) {
    scan('cacheStorage', `${entry.cache}:${entry.url}`, entry.body);
  }
  state.serviceWorkerScripts.forEach((script, index) =>
    scan('serviceWorker', `registration[${index}]`, script),
  );
  state.urls.forEach((url, index) => scan('url', `url[${index}]`, url));
  return findings;
}

/** Cookie names the portal may legitimately expose to script: none carry the session. */
export const BFF_SESSION_COOKIE_NAME = '__Host-bp_session';

/** The session cookie is HttpOnly, so it must never be readable from `document.cookie`. */
export function sessionCookieVisibleToScript(cookies: string): boolean {
  return cookies
    .split(';')
    .some((part) => part.trim().startsWith(`${BFF_SESSION_COOKIE_NAME}=`));
}
