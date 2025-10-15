/**
 * dbFactory
 * Returns a Supabase client bound to the appropriate schema
 * This is the core abstraction that enables per-schema isolation
 */

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Create a Supabase client (schema routing handled at query level)
 */
export function dbFactory() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

/**
 * Helper to get the client (schema routing via repository layer)
 */
export function getTenantClient(_schemaName: string | null) {
  return dbFactory();
}
