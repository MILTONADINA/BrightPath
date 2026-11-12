/**
 * FR-005 (ADR-005, CLAUDE.md rule 3): in BFF mode (every production build) no
 * supabase-js client is constructed; `supabase` is a fail-closed stand-in that
 * throws on any use. Only the supabase-direct transitional path (dev/test
 * builds with the exact opt-in) builds the persisted browser provider session,
 * which remains a documented release blocker.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/types';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { createDisabledProviderClient } from '@/lib/auth/provider-sdk-disabled';
import { isBffSessionMode } from '@/lib/bff/web-session/session-mode.config';
import { handleSupabaseError } from '@/lib/offlineMode';
import { prodConsole } from '@/lib/production-logger';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

function createTransitionalClient(): SupabaseClient<Database> {
  if (!supabaseUrl || !supabasePublishableKey) {
    prodConsole.warn('[Supabase] Missing environment variables. App will run in offline mode.');
  }

  return createClient<Database>(
    supabaseUrl || 'http://localhost:54321',
    supabasePublishableKey || 'dummy-key-for-offline-mode',
    {
      auth: {
        storage: createDurableAuthStorage(),
        persistSession: true,
        autoRefreshToken: true,
      },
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
}

export const supabase: SupabaseClient<Database> = isBffSessionMode()
  ? createDisabledProviderClient<SupabaseClient<Database>>()
  : createTransitionalClient();
