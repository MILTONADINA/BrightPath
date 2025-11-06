import { supabase } from "@/integrations/supabase/client.ts";

/**
 * Wrapper to prevent TypeScript deep type inference errors with Supabase
 */
export const query = {
  from: (table: string): unknown => {
    return (supabase as Record<string, unknown>).from(table);
  }
};
