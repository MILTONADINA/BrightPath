/**
 * Feature 51 FR-004/FR-007: in BFF mode the browser must hold no provider
 * token. Removes the persisted Supabase auth entries and the other
 * script-readable credential carriers a pre-cutover build wrote, so staff
 * signing in again at cutover start from a clean origin.
 */

type KeyedStorage = Pick<Storage, 'length' | 'key' | 'removeItem'>;

/** `sb-<project>-auth-token` (+ `-code-verifier`), and the older supabase.auth.token key. */
const SUPABASE_AUTH_KEY = /^(sb-.+-auth-token(-code-verifier|\.\d+)?|supabase\.auth\.token)$/;
const OTHER_CREDENTIAL_KEYS = new Set(['impersonation_token', 'csrf_token']);

export const isLegacyCredentialKey = (key: string): boolean =>
  SUPABASE_AUTH_KEY.test(key) || OTHER_CREDENTIAL_KEYS.has(key);

function purge(storage: KeyedStorage | undefined): number {
  if (!storage) return 0;
  let removed = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) keys.push(key);
    }
    for (const key of keys) {
      if (!isLegacyCredentialKey(key)) continue;
      storage.removeItem(key);
      removed += 1;
    }
  } catch {
    // Storage may be blocked; nothing readable means nothing to purge.
  }
  return removed;
}

export interface LegacySessionPurgeTargets {
  local?: KeyedStorage;
  session?: KeyedStorage;
}

/** Returns how many credential entries were removed. Never throws. */
export function purgeLegacyBrowserSession(
  targets: LegacySessionPurgeTargets = {
    local: typeof localStorage === 'undefined' ? undefined : localStorage,
    session: typeof sessionStorage === 'undefined' ? undefined : sessionStorage,
  },
): number {
  return purge(targets.local) + purge(targets.session);
}
