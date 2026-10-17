import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/types';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { handleSupabaseError } from '@/lib/offlineMode';
import { prodConsole } from '@/lib/production-logger';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  prodConsole.warn('[Supabase] Missing environment variables. App will run in offline mode.');
}

export const supabase = createClient<Database>(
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
