import { supabase } from "@/integrations/supabase/client.ts";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Wrapper to prevent TypeScript deep type inference errors with Supabase
 */
export const query = supabase as SupabaseClient<Database>;

