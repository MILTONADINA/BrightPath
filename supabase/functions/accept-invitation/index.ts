import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { token, temp_password, new_password } = await req.json();

    if (!token || !temp_password || !new_password) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create service role client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get invitation by token
    const { data: invitation, error: inviteError } = await supabaseAdmin
      .from('user_invitations_v2')
      .select('*')
      .eq('invitation_token', token)
      .eq('status', 'pending')
      .single();

    if (inviteError || !invitation) {
      console.error("Invitation not found:", inviteError);
      return new Response(
        JSON.stringify({ error: "Invitation not found or has expired" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if invitation has expired
    if (new Date(invitation.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: "Invitation has expired" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify temporary password using bcrypt
    const bcrypt = await import("https://deno.land/x/bcrypt@v0.4.1/mod.ts");
    const passwordMatch = await bcrypt.compare(temp_password, invitation.temp_password_hash);
    
    if (!passwordMatch) {
      console.error("Temporary password verification failed");
      return new Response(
        JSON.stringify({ error: "Invalid temporary password" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create auth user with new password
    const email = invitation.email || `${invitation.username}@temp.local`;
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: new_password,
      email_confirm: true,
      user_metadata: {
        full_name: invitation.display_name,
        username: invitation.username,
      },
    });

    if (authError || !authData.user) {
      console.error("Error creating user:", authError);
      return new Response(
        JSON.stringify({ error: "Failed to create user account" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create profile
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: authData.user.id,
      tenant_id: invitation.tenant_id,
      school_id: null, // Will be set via user_schools
      full_name: invitation.display_name,
      email: invitation.email,
      phone: invitation.phone,
    });

    if (profileError) {
      console.error("Error creating profile:", profileError);
    }

    // Assign role
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
      user_id: authData.user.id,
      role: invitation.role,
      tenant_id: invitation.tenant_id,
      school_id: null,
    });

    if (roleError) {
      console.error("Error assigning role:", roleError);
    }

    // Create username identity
    const { error: usernameError } = await supabaseAdmin.from("username_identities").insert({
      user_id: authData.user.id,
      username: invitation.username,
      canonical_username: invitation.username.toLowerCase(),
      display_name: invitation.display_name,
      tenant_id: invitation.tenant_id,
    });

    if (usernameError) {
      console.error("Error creating username identity:", usernameError);
    }

    // If this is a staff role, create staff record
    const staffRoles = ['teacher', 'hod', 'admin', 'principal', 'finance', 'exam_officer'];
    if (staffRoles.includes(invitation.role)) {
      if (invitation.department_id) {
        const { error: staffError } = await supabaseAdmin.rpc('create_staff_with_profile', {
          p_full_name: invitation.display_name,
          p_email: email,
          p_phone: invitation.phone || '',
          p_department_id: invitation.department_id,
          p_hire_date: new Date().toISOString().split('T')[0]
        });

        if (staffError) {
          console.error('Error creating staff via RPC:', staffError);
        }
      } else {
        console.log('No department specified for staff member');
      }
    }

    // Mark invitation as accepted
    await supabaseAdmin
      .from("user_invitations_v2")
      .update({ 
        status: 'accepted',
        accepted_at: new Date().toISOString()
      })
      .eq("id", invitation.id);

    // Log audit event
    await supabaseAdmin.from('audit_logs').insert({
      tenant_id: invitation.tenant_id,
      user_id: authData.user.id,
      action: 'INVITATION_ACCEPTED',
      entity_type: 'user_invitation',
      entity_id: invitation.id,
      metadata: {
        username: invitation.username,
        role: invitation.role
      }
    });

    console.log("Invitation accepted successfully for user:", authData.user.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Account created successfully",
        user_id: authData.user.id
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in accept-invitation:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
};

serve(handler);
