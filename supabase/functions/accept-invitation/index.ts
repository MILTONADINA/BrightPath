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
    const { email, temporaryPassword, newPassword } = await req.json();

    if (!email || !temporaryPassword || !newPassword) {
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

    // Verify invitation and get setup data
    const { data: verifyData, error: verifyError } = await supabaseAdmin.rpc(
      "verify_invitation_and_setup",
      {
        p_email: email,
        p_temporary_password: temporaryPassword,
        p_new_password: newPassword,
      }
    );

    if (verifyError || !verifyData?.success) {
      console.error("Verification error:", verifyError || verifyData?.error);
      return new Response(
        JSON.stringify({ error: verifyData?.error || "Verification failed" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create auth user with new password
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: newPassword,
      email_confirm: true,
      user_metadata: {
        full_name: verifyData.full_name,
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
      tenant_id: verifyData.tenant_id,
      school_id: verifyData.school_id,
      full_name: verifyData.full_name,
      email: email,
    });

    if (profileError) {
      console.error("Error creating profile:", profileError);
    }

    // Assign role
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
      user_id: authData.user.id,
      role: verifyData.role,
      tenant_id: verifyData.tenant_id,
      school_id: verifyData.school_id,
    });

    if (roleError) {
      console.error("Error assigning role:", roleError);
    }

    // If this is a staff role, create staff record and departments
    const staffRoles = ['teacher', 'hod', 'admin', 'principal', 'finance', 'exam_officer'];
    if (staffRoles.includes(verifyData.role)) {
      // Get invitation metadata for departments
      const { data: invitation } = await supabaseAdmin
        .from('user_invitations')
        .select('metadata')
        .eq('id', verifyData.invitation_id)
        .single();

      const metadata = invitation?.metadata as any || {};
      const departmentIds = metadata.department_ids || [];
      const hireDate = metadata.hire_date || new Date().toISOString().split('T')[0];

      // Create staff record using RPC (if primary department exists) or direct insert
      if (departmentIds.length > 0 && metadata.primary_department_id) {
        const { error: staffError } = await supabaseAdmin.rpc('create_staff_with_profile', {
          p_full_name: verifyData.full_name,
          p_email: email,
          p_phone: '',
          p_department_id: metadata.primary_department_id,
          p_hire_date: hireDate
        });

        if (staffError) {
          console.error('Error creating staff via RPC:', staffError);
        } else {
          // Get the created staff record
          const { data: staffRecord } = await supabaseAdmin
            .from('staff')
            .select('id')
            .eq('profile_id', authData.user.id)
            .single();

          // Create staff_departments entries for all departments
          if (staffRecord && departmentIds.length > 0) {
            const staffDeptEntries = departmentIds.map((deptId: string, idx: number) => ({
              staff_id: staffRecord.id,
              department_id: deptId,
              is_primary: idx === 0
            }));

            await supabaseAdmin
              .from('staff_departments')
              .insert(staffDeptEntries);
          }
        }
      } else {
        // No department specified, create basic staff record
        console.log('No departments specified for staff member, skipping staff record creation');
      }
    }

    // Add to user_schools
    const { error: schoolError } = await supabaseAdmin.from("user_schools").insert({
      user_id: authData.user.id,
      school_id: verifyData.school_id,
    });

    if (schoolError) {
      console.error("Error linking school:", schoolError);
    }

    // Mark invitation as used
    await supabaseAdmin
      .from("user_invitations")
      .update({ used: true })
      .eq("id", verifyData.invitation_id);

    // Initialize onboarding state for end user
    const { error: onboardingError } = await supabaseAdmin
      .from("onboarding_state")
      .insert({
        user_id: authData.user.id,
        tenant_id: verifyData.tenant_id,
        persona: 'end_user',
        current_step: 0,
        total_steps: 6,
        completed_steps: [],
        skipped_steps: [],
        metadata: { invitation_id: verifyData.invitation_id }
      });

    if (onboardingError) {
      console.error("Error creating onboarding state:", onboardingError);
    }

    // Generate session for auto-login (same as onboarding-confirm)
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });

    if (linkError || !linkData) {
      console.error("Error generating magic link:", linkError);
      // Fallback: return success and let user login manually
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Account created successfully. Please log in with your new password.",
          requiresOnboarding: true
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Redirect using the generated action link for auto-login
    return Response.redirect(linkData.properties.action_link, 302);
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
