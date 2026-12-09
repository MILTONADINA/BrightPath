/**
 * Feature 51 FR-004/FR-007: in BFF mode the browser must hold no provider
 * token. Removes the persisted Supabase auth entries and the other
 * script-readable credential carriers a pre-cutover build wrote, so staff
 * signing in again at cutover start from a clean origin.
 */

import { browserPurge } from '../auth/durable-auth-storage';
export { isLegacyCredentialKey } from '../auth/browser-store-purge';

/** Returns how many credential entries were removed. Never throws. */
export function purgeLegacyBrowserSession(): number {
  return browserPurge.legacyCredentials();
}
