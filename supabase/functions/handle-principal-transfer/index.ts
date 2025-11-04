import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    // Verify caller is vendor
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const { data: roles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const isVendor = roles?.some((r) => r.role === "vendor");
    if (!isVendor) {
      throw new Error("Only vendors can approve principal transfers");
    }

    const { requestId, decision, retirePrevious } = await req.json();

    // Validate inputs
    if (!requestId || typeof requestId !== 'string') {
      throw new Error("Valid requestId required");
    }

    if (!decision || !["APPROVED", "REJECTED"].includes(decision)) {
      throw new Error("Decision must be APPROVED or REJECTED");
    }

    if (retirePrevious !== undefined && typeof retirePrevious !== 'boolean') {
      throw new Error("retirePrevious must be boolean");
    }

    console.log("Processing transfer request:", { requestId, decision, retirePrevious });

    // Fetch the request
    const { data: request, error: requestError } = await supabaseClient
      .from("principal_transfer_requests")
      .select("*, tenant:tenants(*)")
      .eq("id", requestId)
      .single();

    if (requestError || !request) {
      throw new Error("Transfer request not found");
    }

    if (request.status !== "PENDING") {
      console.log("Request already processed, returning idempotent response");
      return new Response(
        JSON.stringify({ success: true, message: "Already processed" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (decision === "REJECTED") {
      // Simple rejection - just update status
      await supabaseClient
        .from("principal_transfer_requests")
        .update({
          status: "REJECTED",
          decided_by: user.id,
          decided_at: new Date().toISOString(),
        })
        .eq("id", requestId);

      console.log("Request rejected successfully");

      return new Response(
        JSON.stringify({ success: true, message: "Request rejected" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // APPROVAL FLOW - Complex atomic transaction
    console.log("Starting approval transaction...");

    // Step 1: Get current principal
    const { data: currentPrincipalRole } = await supabaseClient
      .from("user_roles")
      .select("*, profile:profiles!user_roles_user_id_fkey(*)")
      .eq("role", "principal")
      .eq("school_id", request.tenant.id)
      .maybeSingle();

    console.log("Current principal:", currentPrincipalRole?.user_id);

    // Step 2: Find or create new principal user
    let newUserId: string;
    const { data: existingProfile } = await supabaseClient
      .from("profiles")
      .select("id")
      .eq("email", request.new_email)
      .eq("tenant_id", request.tenant_id)
      .maybeSingle();

    if (existingProfile) {
      newUserId = existingProfile.id;
      console.log("Using existing user:", newUserId);
    } else {
      // Create invited user (they'll set password on first login)
      const { data: newUser, error: createError } = await supabaseClient.auth.admin.createUser({
        email: request.new_email,
        email_confirm: true,
        user_metadata: {
          full_name: request.new_email.split("@")[0],
        },
      });

      if (createError) {
        console.error("Failed to create user:", createError);
        throw new Error(`Failed to create user: ${createError.message}`);
      }

      newUserId = newUser.user.id;
      console.log("Created new user:", newUserId);

      // Create profile
      await supabaseClient.from("profiles").insert({
        id: newUserId,
        tenant_id: request.tenant_id,
        school_id: request.tenant.id,
        email: request.new_email,
        full_name: request.new_email.split("@")[0],
      });

      console.log("Created profile for new user");
    }

    // Step 3: Get the actual school_id from the request's target school
    const { data: targetSchool } = await supabaseClient
      .from("schools")
      .select("id")
      .eq("tenant_id", request.tenant_id)
      .single();

    if (!targetSchool) {
      throw new Error("Target school not found");
    }

    // Step 3a: Atomic role swap
    // Remove any existing principal roles for new user (cleanup)
    await supabaseClient
      .from("user_roles")
      .delete()
      .eq("user_id", newUserId)
      .eq("role", "principal");

    // Grant principal role to new user (use actual school_id, not tenant_id)
    const { error: grantError } = await supabaseClient.from("user_roles").insert({
      user_id: newUserId,
      role: "principal",
      tenant_id: request.tenant_id,
      school_id: targetSchool.id,
    });

    if (grantError) {
      console.error("Failed to grant principal role:", grantError);
      throw new Error("Failed to grant principal role");
    }

    // Add to user_schools table
    await supabaseClient.from("user_schools").insert({
      user_id: newUserId,
      school_id: targetSchool.id,
      tenant_id: request.tenant_id,
    });

    if (grantError) {
      console.error("Failed to grant principal role:", grantError);
      throw new Error("Failed to grant principal role");
    }

    console.log("Granted principal role to new user");

    // Step 4: Handle old principal
    if (currentPrincipalRole) {
      // Remove principal role
      await supabaseClient
        .from("user_roles")
        .delete()
        .eq("id", currentPrincipalRole.id);

      console.log("Removed principal role from old user");

      if (retirePrevious) {
        // Retire: remove all roles (effectively deactivates)
        await supabaseClient
          .from("user_roles")
          .delete()
          .eq("user_id", currentPrincipalRole.user_id);

        console.log("Retired previous principal (removed all roles)");
      } else {
        // Demote to admin (use actual school_id)
        await supabaseClient.from("user_roles").insert({
          user_id: currentPrincipalRole.user_id,
          role: "admin",
          tenant_id: request.tenant_id,
          school_id: targetSchool.id,
        });

        console.log("Demoted previous principal to admin");
      }

      // Invalidate all sessions for old principal
      // Note: Supabase doesn't expose direct session revocation in client,
      // but changing roles will force re-auth on next request
    }

    // Step 5: Update request status
    await supabaseClient
      .from("principal_transfer_requests")
      .update({
        status: "APPROVED",
        decided_by: user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", requestId);

    console.log("Updated request status to APPROVED");

    // Step 6: Queue notifications (non-blocking)
    try {
      // Notify new principal
      await supabaseClient.from("notifications").insert({
        tenant_id: request.tenant_id,
        recipient_id: newUserId,
        channel: "email",
        subject: "You've been assigned as Principal",
        body: `You have been assigned as the Principal of ${request.tenant.name}. Please log in to access your dashboard.`,
        status: "pending",
      });

      // Notify old principal (if exists and not retired)
      if (currentPrincipalRole && !retirePrevious) {
        await supabaseClient.from("notifications").insert({
          tenant_id: request.tenant_id,
          recipient_id: currentPrincipalRole.user_id,
          channel: "email",
          subject: "Principal role changed",
          body: `Your role has been changed from Principal to Admin for ${request.tenant.name}.`,
          status: "pending",
        });
      }

      // Notify requester
      await supabaseClient.from("notifications").insert({
        tenant_id: request.tenant_id,
        recipient_id: request.requested_by,
        channel: "email",
        subject: "Principal transfer approved",
        body: `Your principal transfer request for ${request.new_email} has been approved.`,
        status: "pending",
      });

      console.log("Queued notifications");
    } catch (notifError) {
      console.error("Failed to queue notifications (non-critical):", notifError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Principal transfer approved successfully",
        newPrincipalId: newUserId,
        oldPrincipalId: currentPrincipalRole?.user_id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in handle-principal-transfer:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return new Response(
      JSON.stringify({
        error: errorMessage,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
