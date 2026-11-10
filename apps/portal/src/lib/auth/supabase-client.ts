import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/types';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { isBffWebSessionEnabled } from '@/lib/auth/bff-web-session';
import { handleSupabaseError } from '@/lib/offlineMode';
import { prodConsole } from '@/lib/production-logger';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  prodConsole.warn('[Supabase] Missing environment variables. App will run in offline mode.');
}

// ADR-005: under the BFF the browser never persists or refreshes a provider
// session. Legacy persisted sessions are purged by bff-web-session on load.
const bffSession = isBffWebSessionEnabled();

export const supabase = createClient<Database>(
  supabaseUrl || 'http://localhost:54321',
  supabasePublishableKey || 'dummy-key-for-offline-mode',
  {
    auth: bffSession
      ? { persistSession: false, autoRefreshToken: false }
      : {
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
