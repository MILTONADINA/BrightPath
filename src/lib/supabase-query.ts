import { supabase } from "@/integrations/supabase/client.ts";

/**
 * Wrapper to prevent TypeScript deep type inference errors with Supabase
 */
export const query = {
  from: (table: string): any => {
    return (supabase as any).from(table) as any;
  }
};

