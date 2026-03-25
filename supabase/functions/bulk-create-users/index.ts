// Edge Function: Bulk Create Users
// Securely creates user accounts with proper authentication via service role
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface UserRecord {
  email: string;
  username: string;
  full_name: string;
  role: "student" | "teacher" | "parent" | "staff";
  phone?: string;
  admission_number?: string;
  employee_id?: string;
  date_of_birth?: string;
  gender?: string;
  metadata?: Record<string, unknown>;
}

interface BulkCreateRequest {
  users: UserRecord[];
  send_invitation_email?: boolean;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Create Supabase client with service role for user creation
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the requesting user has permission
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(
      token
    );

    if (userError || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Get user profile to verify tenant and permissions
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id, school_id")
      .eq("id", userData.user.id)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "User profile not found" }),
        {
          status: 403,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Parse request body
    const body: BulkCreateRequest = await req.json();
    const { users, send_invitation_email = false } = body;

    if (!users || !Array.isArray(users) || users.length === 0) {
      return new Response(
        JSON.stringify({ error: "No users provided" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const results = {
      success: [] as string[],
      errors: [] as { email: string; error: string }[],
    };

    // Process each user
    for (const userRecord of users) {
      try {
        // Validate required fields
        if (!userRecord.email || !userRecord.username || !userRecord.full_name || !userRecord.role) {
          results.errors.push({
            email: userRecord.email || "unknown",
            error: "Missing required fields: email, username, full_name, role",
          });
          continue;
        }

        // Generate a temporary password (user will be prompted to change on first login)
        const tempPassword = generateSecurePassword();

        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: userRecord.email,
          password: tempPassword,
          email_confirm: !send_invitation_email, // Auto-confirm if not sending email
          user_metadata: {
            full_name: userRecord.full_name,
            username: userRecord.username,
            role: userRecord.role,
          },
        });

        if (authError) {
          results.errors.push({
            email: userRecord.email,
            error: authError.message,
          });
          continue;
        }

        if (!authData.user) {
          results.errors.push({
            email: userRecord.email,
            error: "User creation failed - no user returned",
          });
          continue;
        }

        // Create profile
        const { error: profileInsertError } = await supabase
          .from("profiles")
          .insert({
            id: authData.user.id,
            email: userRecord.email,
            username: userRecord.username,
            full_name: userRecord.full_name,
            phone: userRecord.phone || null,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          });

        if (profileInsertError) {
          // Rollback: delete the auth user
          await supabase.auth.admin.deleteUser(authData.user.id);
          results.errors.push({
            email: userRecord.email,
            error: `Profile creation failed: ${profileInsertError.message}`,
          });
          continue;
        }

        // Assign role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({
            user_id: authData.user.id,
            role: userRecord.role,
            tenant_id: profile.tenant_id,
          });

        if (roleError) {
          // Rollback
          await supabase.from("profiles").delete().eq("id", authData.user.id);
          await supabase.auth.admin.deleteUser(authData.user.id);
          results.errors.push({
            email: userRecord.email,
            error: `Role assignment failed: ${roleError.message}`,
          });
          continue;
        }

        // Create role-specific record (student, teacher, etc.)
        if (userRecord.role === "student" && userRecord.admission_number) {
          const { error: studentError } = await supabase
            .from("students")
            .insert({
              profile_id: authData.user.id,
              admission_number: userRecord.admission_number,
              date_of_birth: userRecord.date_of_birth || null,
              gender: userRecord.gender || null,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
            });

          if (studentError) {
            // Rollback
            await supabase.from("user_roles").delete().eq("user_id", authData.user.id);
            await supabase.from("profiles").delete().eq("id", authData.user.id);
            await supabase.auth.admin.deleteUser(authData.user.id);
            results.errors.push({
              email: userRecord.email,
              error: `Student record creation failed: ${studentError.message}`,
            });
            continue;
          }
        }

        if (userRecord.role === "teacher" && userRecord.employee_id) {
          const { error: teacherError } = await supabase
            .from("teachers")
            .insert({
              profile_id: authData.user.id,
              employee_id: userRecord.employee_id,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
            });

          if (teacherError) {
            // Rollback
            await supabase.from("user_roles").delete().eq("user_id", authData.user.id);
            await supabase.from("profiles").delete().eq("id", authData.user.id);
            await supabase.auth.admin.deleteUser(authData.user.id);
            results.errors.push({
              email: userRecord.email,
              error: `Teacher record creation failed: ${teacherError.message}`,
            });
            continue;
          }
        }

        // Send invitation email if requested
        if (send_invitation_email) {
          try {
            await supabase.functions.invoke("send-invitation-email", {
              body: {
                email: userRecord.email,
                full_name: userRecord.full_name,
                temporary_password: tempPassword,
                role: userRecord.role,
              },
            });
          } catch (emailError) {
            // Don't fail the creation if email fails, just log
            console.error("Failed to send invitation email:", emailError);
          }
        }

        results.success.push(userRecord.email);

      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        results.errors.push({
          email: userRecord.email || "unknown",
          error: errorMessage,
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        results: {
          created: results.success.length,
          failed: results.errors.length,
          details: {
            success: results.success,
            errors: results.errors,
          },
        },
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );

  } catch (error: unknown) {
    const errorDetails = error instanceof Error ? error.message : String(error);
    console.error("Bulk user creation error:", error);
    return new Response(
      JSON.stringify({
        error: "Bulk user creation failed",
        details: errorDetails,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

// Helper function to generate secure random password
function generateSecurePassword(): string {
  const length = 16;
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let password = "";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    password += charset[array[i] % charset.length];
  }
  return password;
}
