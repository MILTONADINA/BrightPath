import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withHmacAuth } from "../_shared/hmac-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp",
};

serve(withHmacAuth(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Starting cleanup of expired organization data...");

    // Call the database function to delete expired organizations
    const { data, error } = await supabase.rpc("delete_expired_organizations");

    if (error) {
      console.error("Error deleting expired organizations:", error);
      throw error;
    }

    console.log("Cleanup completed:", data);

    return new Response(
      JSON.stringify({
        success: true,
        deleted_count: data.deleted_count,
        message: `Successfully deleted ${data.deleted_count} expired organization(s)`,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Cleanup error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error occurred",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}, 'HMAC_WEBHOOK_SECRET_CLEANUP_EXPIRED', corsHeaders));
