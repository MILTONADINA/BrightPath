import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/types';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { isBffWebSessionMode } from '@/lib/auth/web-session/mode';
import {
  guardBrowserAuth,
  NO_BROWSER_AUTH_STORAGE,
} from '@/lib/auth/web-session/supabase-guard';
import { handleSupabaseError } from '@/lib/offlineMode';
import { prodConsole } from '@/lib/production-logger';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// INV-SEC-028: in web-session mode the portal holds no provider session at
// all. The legacy persisted session below is the documented ADR-005
// non-conformance: production builds never reach it (isBffWebSessionMode() is
// always true there) and it remains only for non-production dev/test.
const webSessionMode = isBffWebSessionMode();

if (!supabaseUrl || !supabasePublishableKey) {
  prodConsole.warn('[Supabase] Missing environment variables. App will run in offline mode.');
}

const client = createClient<Database>(
  supabaseUrl || 'http://localhost:54321',
  supabasePublishableKey || 'dummy-key-for-offline-mode',
  {
    auth: webSessionMode
      ? {
          storage: NO_BROWSER_AUTH_STORAGE,
          persistSession: false,
          autoRefreshToken: false,
          // Never adopt provider tokens from a crafted URL fragment.
          detectSessionInUrl: false,
        }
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

export const supabase = webSessionMode ? guardBrowserAuth(client) : client;
