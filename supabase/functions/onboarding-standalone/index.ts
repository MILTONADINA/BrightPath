import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface StandaloneRequest {
  school_name: string;
  country_code: string;
  region?: string;
  institution_level: string;
  deputy_email?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const {
      school_name,
      country_code,
      region,
      institution_level,
      deputy_email,
    }: StandaloneRequest = await req.json();

    // Validate input
    if (!school_name || !country_code || !institution_level) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Check if user already has a tenant (idempotency)
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("tenant_id, school_id")
      .eq("id", user.id)
      .single();

    if (existingProfile?.tenant_id) {
      return new Response(
        JSON.stringify({
          tenant_id: existingProfile.tenant_id,
          school_id: existingProfile.school_id,
          message: "School already created",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create tenant
    const { data: tenant, error: tenantError } = await supabaseAdmin
      .from("tenants")
      .insert({
        name: school_name,
        mode: "standalone",
        country_code,
        setup_status: "in_progress",
      })
      .select()
      .single();

    if (tenantError || !tenant) {
      console.error("Error creating tenant:", tenantError);
      return new Response(
        JSON.stringify({ error: "Failed to create school" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create school
    const { data: school, error: schoolError } = await supabaseAdmin
      .from("schools")
      .insert({
        tenant_id: tenant.id,
        name: school_name,
        type: institution_level,
      })
      .select()
      .single();

    if (schoolError || !school) {
      console.error("Error creating school:", schoolError);
      return new Response(
        JSON.stringify({ error: "Failed to create school record" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update or create profile
    await supabaseAdmin
      .from("profiles")
      .upsert({
        id: user.id,
        tenant_id: tenant.id,
        school_id: school.id,
        full_name: user.user_metadata.full_name,
        email: user.email,
      });

    // Assign principal role
    await supabaseAdmin
      .from("user_roles")
      .insert({
        user_id: user.id,
        role: "principal",
        school_id: school.id,
      });

    // Send deputy principal invite if provided
    if (deputy_email && deputy_email !== user.email) {
      try {
        const inviteToken = crypto.randomUUID();
        const inviteUrl = `${Deno.env.get("SUPABASE_URL")}/auth/accept-invite?token=${inviteToken}&school=${school.id}&role=deputy_principal`;

        await resend.emails.send({
          from: "SchoolHub <onboarding@resend.dev>",
          to: [deputy_email],
          subject: `You've been invited to ${school_name}`,
          html: `
            <!DOCTYPE html>
            <html>
              <body style="font-family: sans-serif; line-height: 1.6;">
                <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                  <h2>You've been invited as Deputy Principal</h2>
                  <p>${user.user_metadata.full_name} has invited you to join <strong>${school_name}</strong> as Deputy Principal.</p>
                  <p><a href="${inviteUrl}" style="background: #0F766E; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 20px 0;">Accept Invitation</a></p>
                  <p style="color: #69717D; font-size: 14px;">This link is valid for 7 days.</p>
                </div>
              </body>
            </html>
          `,
        });

        console.log("Deputy principal invite sent to:", deputy_email);
      } catch (emailError) {
        console.error("Error sending deputy invite:", emailError);
        // Don't fail the request
      }
    }

    return new Response(
      JSON.stringify({
        tenant_id: tenant.id,
        school_id: school.id,
        message: "School created successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error in onboarding-standalone:", error);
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
