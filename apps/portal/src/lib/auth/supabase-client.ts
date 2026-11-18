import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/types';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { isBffWebSessionMode } from '@/lib/bff/bff-mode';
import { createMemoryAuthStorage } from '@/lib/bff/memory-auth-storage';
import { handleSupabaseError } from '@/lib/offlineMode';
import { prodConsole } from '@/lib/production-logger';
import { isProviderAuthForbidden } from '@/lib/web-session/session-mode';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  prodConsole.warn('[Supabase] Missing environment variables. App will run in offline mode.');
}

/**
 * Feature 42 FR-002 / FR-007: outside the non-production legacy mode the
 * browser must never hold a provider session. This client then persists
 * nothing, refreshes nothing, ignores sessions in the URL and has a storage
 * that drops every write, so no provider token can reach localStorage even if
 * a stray call slips through. (The generated
 * `integrations/supabase/client.ts` still sets `persistSession: true`; it can
 * change only through its generator - see the feature 42 open questions.)
 */
const nonPersistingStorage = {
  getItem: (_key: string): string | null => null,
  setItem: (_key: string, _value: string): void => undefined,
  removeItem: (_key: string): void => undefined,
};

function authOptions() {
  // Feature 51 FR-004: BFF mode likewise keeps no provider session (in-memory store).
  if (isProviderAuthForbidden() || isBffWebSessionMode()) {
    return {
      storage: isProviderAuthForbidden() ? nonPersistingStorage : createMemoryAuthStorage(),
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    };
  }
  return {
    storage: createDurableAuthStorage(),
    persistSession: true,
    autoRefreshToken: true,
  };
}

/** Auth options applied to the browser client. Call-time so tests can stub the session mode. */
export function browserAuthOptions(): ReturnType<typeof authOptions> {
  return authOptions();
}

export const supabase = createClient<Database>(
  supabaseUrl || 'http://localhost:54321',
  supabasePublishableKey || 'dummy-key-for-offline-mode',
  {
    auth: authOptions(),
    global: {
      fetch: async (url, options) => {
        try {
          return await fetch(url, options);
        } catch (error) {
          if (!navigator.onLine) handleSupabaseError(error);
          if (import.meta.env.DEV) {
            prodConsole.warn('[Supabase] Network request failed:', error);
          }
          throw error;
        }
      },
    },
  },
);
