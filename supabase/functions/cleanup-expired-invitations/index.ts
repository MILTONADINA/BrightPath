import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Archive expired invitations
    const { data: expiredInvitations, error: updateError } = await supabaseAdmin
      .from('user_invitations_v2')
      .update({ status: 'expired' })
      .eq('status', 'pending')
      .lt('expires_at', new Date().toISOString())
      .select('id, username');

    if (updateError) {
      console.error("Error updating expired invitations:", updateError);
      throw updateError;
    }

    const count = expiredInvitations?.length || 0;
    console.log(`Archived ${count} expired invitations`);

    // Log cleanup action
    if (count > 0) {
      await supabaseAdmin
        .from('audit_logs')
        .insert({
          action: 'INVITATIONS_CLEANUP',
          entity_type: 'system',
          metadata: {
            expired_count: count,
            invitation_ids: expiredInvitations.map(i => i.id)
          }
        });
    }

    return new Response(
      JSON.stringify({
        success: true,
        archived: count,
        message: `Successfully archived ${count} expired invitation(s)`
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  } catch (error) {
    console.error("Error in cleanup-expired-invitations:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
};

serve(handler);
