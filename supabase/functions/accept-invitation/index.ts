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

    // Create auth user with new password (use email if provided, otherwise generate one)
    const email = invitation.email || `${invitation.username}@${invitation.tenant_id}.temp.local`;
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
        JSON.stringify({ error: authError?.message || "Failed to create user account" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get tenant's school_id for profile
    const { data: tenant } = await supabaseAdmin
      .from("tenants")
      .select("id")
      .eq("id", invitation.tenant_id)
      .single();

    // Get primary school for tenant
    const { data: school } = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("tenant_id", invitation.tenant_id)
      .limit(1)
      .single();

    const schoolId = school?.id || null;

    // Create profile
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: authData.user.id,
      tenant_id: invitation.tenant_id,
      school_id: schoolId,
      full_name: invitation.display_name,
      email: invitation.email,
      phone: invitation.phone,
    });

    if (profileError) {
      console.error("Error creating profile:", profileError);
      throw new Error("Failed to create user profile");
    }

    // Assign role
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
      user_id: authData.user.id,
      role: invitation.role,
      tenant_id: invitation.tenant_id,
      school_id: schoolId,
    });

    if (roleError) {
      console.error("Error assigning role:", roleError);
      throw new Error("Failed to assign user role");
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
      throw new Error("Failed to create username identity");
    }

    // If school_id exists, add to user_schools
    if (schoolId) {
      const { error: userSchoolError } = await supabaseAdmin.from("user_schools").insert({
        user_id: authData.user.id,
        school_id: schoolId,
        tenant_id: invitation.tenant_id,
        is_primary: true,
      });

      if (userSchoolError) {
        console.error("Error adding user to school:", userSchoolError);
      }
    }

    // If this is a staff role and has department, create staff record
    const staffRoles = ['teacher', 'hod', 'admin', 'principal', 'finance', 'exam_officer'];
    if (staffRoles.includes(invitation.role) && invitation.department_id) {
      // Generate employee number
      const { count } = await supabaseAdmin
        .from('staff')
        .select('*', { count: 'exact', head: true })
        .eq('profile_id', authData.user.id);
      
      const employeeNumber = `EMP-${new Date().toISOString().split('T')[0].replace(/-/g, '')}-${String((count || 0) + 1).padStart(3, '0')}`;

      const { error: staffError } = await supabaseAdmin.from("staff").insert({
        profile_id: authData.user.id,
        employee_number: employeeNumber,
        department_id: invitation.department_id,
        hire_date: new Date().toISOString().split('T')[0],
      });

      if (staffError) {
        console.error("Error creating staff record:", staffError);
      } else {
        // Get staff_id for department assignment
        const { data: staffRecord } = await supabaseAdmin
          .from("staff")
          .select("id")
          .eq("profile_id", authData.user.id)
          .single();

        if (staffRecord) {
          // Add to staff_departments
          await supabaseAdmin.from("staff_departments").insert({
            staff_id: staffRecord.id,
            department_id: invitation.department_id,
            is_primary: true,
          });
        }
      }
    }

    // If this is a student role and has class, create student record
    if (invitation.role === 'student' && invitation.class_id) {
      // Generate admission number
      const { count } = await supabaseAdmin
        .from('students')
        .select('*', { count: 'exact', head: true });
      
      const admissionNumber = `STU-${new Date().getFullYear()}-${String((count || 0) + 1).padStart(4, '0')}`;

      const { error: studentError } = await supabaseAdmin.from("students").insert({
        profile_id: authData.user.id,
        admission_number: admissionNumber,
        admission_date: new Date().toISOString().split('T')[0],
        status: 'active',
      });

      if (studentError) {
        console.error("Error creating student record:", studentError);
      } else {
        // Get student_id for enrollment
        const { data: studentRecord } = await supabaseAdmin
          .from("students")
          .select("id")
          .eq("profile_id", authData.user.id)
          .single();

        if (studentRecord && invitation.class_id) {
          // Get current academic year
          const { data: currentYear } = await supabaseAdmin
            .from("academic_years")
            .select("id")
            .eq("tenant_id", invitation.tenant_id)
            .eq("is_current", true)
            .single();

          if (currentYear) {
            // Enroll in class
            await supabaseAdmin.from("enrollments").insert({
              student_id: studentRecord.id,
              class_section_id: invitation.class_id,
              academic_year_id: currentYear.id,
              enrollment_date: new Date().toISOString().split('T')[0],
              status: 'active',
            });
          } else {
            console.error("No current academic year found for tenant");
          }
        }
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
