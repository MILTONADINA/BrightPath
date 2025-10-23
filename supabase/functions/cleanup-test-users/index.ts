import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withHmacAuth } from "../_shared/hmac-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp",
};

Deno.serve(withHmacAuth(async (req) => {
  try {
    // Use service role key for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Dev safeguard: require explicit confirmation string in request body
    const { confirm } = await req.json().catch(() => ({}));
    if (confirm !== "DELETE_ALL") {
      return new Response(
        JSON.stringify({ error: "Confirmation required. Send { confirm: 'DELETE_ALL' }" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[cleanup-test-users] Starting cleanup (dev mode)");

    // Get all users from auth.users
    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      console.error("[cleanup-test-users] Error listing users:", listError);
      return new Response(
        JSON.stringify({ error: "Failed to list users", details: listError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[cleanup-test-users] Found ${users.length} users to delete`);

    const deletedUsers = [];
    const errors = [];

    for (const authUser of users) {
      try {
        console.log(`[cleanup-test-users] Deleting user: ${authUser.id} (${authUser.email})`);

        // Delete from auth.users (this will cascade to related tables via ON DELETE CASCADE)
        const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(authUser.id);

        if (deleteError) {
          console.error(`[cleanup-test-users] Error deleting user ${authUser.id}:`, deleteError);
          errors.push({
            userId: authUser.id,
            email: authUser.email,
            error: deleteError.message,
          });
        } else {
          deletedUsers.push({
            userId: authUser.id,
            email: authUser.email,
          });
        }
      } catch (err) {
        console.error(`[cleanup-test-users] Exception deleting user ${authUser.id}:`, err);
        errors.push({
          userId: authUser.id,
          email: authUser.email,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    // Clean up any orphaned records (in case cascades didn't work)
    console.log("[cleanup-test-users] Cleaning up orphaned tenant data...");
    
    // Delete all tenants (this should cascade to related tables)
    const { error: tenantsError } = await supabaseAdmin
      .from("tenants")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");

    if (tenantsError) {
      console.error("[cleanup-test-users] Error cleaning tenants:", tenantsError);
    }

    // Delete all organizations
    const { error: orgsError } = await supabaseAdmin
      .from("organizations")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");

    if (orgsError) {
      console.error("[cleanup-test-users] Error cleaning organizations:", orgsError);
    }

    console.log("[cleanup-test-users] Cleanup completed successfully");

    return new Response(
      JSON.stringify({
        success: true,
        message: "Test users cleanup completed",
        deletedCount: deletedUsers.length,
        deletedUsers,
        errors: errors.length > 0 ? errors : undefined,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[cleanup-test-users] Fatal error:", error);
    return new Response(
      JSON.stringify({
        error: "Cleanup failed",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}, 'HMAC_WEBHOOK_SECRET_CLEANUP_TEST_USERS', corsHeaders));
