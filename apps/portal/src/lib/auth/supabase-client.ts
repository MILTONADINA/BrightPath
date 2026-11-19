/** ADR-005: no provider SDK construction, URL-token consumption or persistence. */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { createDisabledProviderClient } from './provider-sdk-disabled';
import { purgeLegacyBrowserSession } from '@/lib/bff/legacy-session-purge';

purgeLegacyBrowserSession();
export const supabase: SupabaseClient<Database> = createDisabledProviderClient<SupabaseClient<Database>>();

/** Compatibility test seam; these options are never passed to a provider SDK. */
export function browserAuthOptions() {
  return {
    persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
    storage: {
      getItem: (_key: string): string | null => null,
      setItem: (_key: string, _value: string): void => undefined,
      removeItem: (_key: string): void => undefined,
    },
  };
}
