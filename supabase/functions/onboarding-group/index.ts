import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface OrganizationRequest {
  name: string;
  billing_email: string;
  billing_phone?: string;
  currency: string;
  region?: string;
}

interface SchoolRequest {
  name: string;
  country_code: string;
  region?: string;
  institution_level: string;
  principal_email: string;
  custom_domain?: string;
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

    const url = new URL(req.url);
    const action = url.pathname.split("/").pop();

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Create Organization
    if (action === "create-org") {
      const orgData: OrganizationRequest = await req.json();

      if (!orgData.name || !orgData.billing_email || !orgData.currency) {
        return new Response(
          JSON.stringify({ error: "Missing required fields" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Create organization
      const { data: organization, error: orgError } = await supabaseAdmin
        .from("organizations")
        .insert({
          name: orgData.name,
          currency: orgData.currency,
        })
        .select()
        .single();

      if (orgError || !organization) {
        console.error("Error creating organization:", orgError);
        return new Response(
          JSON.stringify({ error: "Failed to create organization" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Link user as owner
      await supabaseAdmin.from("org_users").insert({
        organization_id: organization.id,
        user_id: user.id,
        role: "owner",
      });

      // Update profile
      await supabaseAdmin
        .from("profiles")
        .update({ email: user.email, full_name: user.user_metadata.full_name })
        .eq("id", user.id);

      return new Response(
        JSON.stringify({
          organization_id: organization.id,
          message: "Organization created successfully",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Add Schools
    if (action === "add-schools") {
      const { organization_id, schools }: { organization_id: string; schools: SchoolRequest[] } =
        await req.json();

      if (!organization_id || !schools || schools.length === 0) {
        return new Response(
          JSON.stringify({ error: "Missing organization_id or schools" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Verify user is owner of organization
      const { data: orgUser } = await supabaseAdmin
        .from("org_users")
        .select("role")
        .eq("organization_id", organization_id)
        .eq("user_id", user.id)
        .single();

      if (!orgUser || orgUser.role !== "owner") {
        return new Response(
          JSON.stringify({ error: "Not authorized for this organization" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const createdSchools = [];
      const invitesSent = [];

      for (const schoolData of schools) {
        try {
          // Create tenant
          const { data: tenant, error: tenantError } = await supabaseAdmin
            .from("tenants")
            .insert({
              name: schoolData.name,
              mode: "group",
              organization_id,
              country_code: schoolData.country_code,
              setup_status: "pending",
            })
            .select()
            .single();

          if (tenantError || !tenant) {
            console.error("Error creating tenant:", tenantError);
            continue;
          }

          // Create school
          const { data: school, error: schoolError } = await supabaseAdmin
            .from("schools")
            .insert({
              tenant_id: tenant.id,
              name: schoolData.name,
              type: schoolData.institution_level,
            })
            .select()
            .single();

          if (schoolError || !school) {
            console.error("Error creating school:", schoolError);
            continue;
          }

          createdSchools.push({ tenant_id: tenant.id, school_id: school.id, name: schoolData.name });

          // Send principal invite
          try {
            // Generate a unique token for the invitation
            const inviteToken = crypto.randomUUID();
            const inviteUrl = `${Deno.env.get("SUPABASE_URL")}/auth/accept-invitation?token=${inviteToken}&school=${school.id}&role=principal`;

            await resend.emails.send({
              from: "SchoolHub <onboarding@resend.dev>",
              to: [schoolData.principal_email],
              subject: `You've been invited to manage ${schoolData.name}`,
              html: `
                <!DOCTYPE html>
                <html>
                  <body style="font-family: sans-serif; line-height: 1.6;">
                    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                      <h2>You've been invited as School Principal</h2>
                      <p>You have been invited to manage <strong>${schoolData.name}</strong> as the Principal.</p>
                      <p><a href="${inviteUrl}" style="background: #0F766E; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 20px 0;">Accept Invitation</a></p>
                      <p style="color: #69717D; font-size: 14px;">This link is valid for 7 days.</p>
                    </div>
                  </body>
                </html>
              `,
            });

            invitesSent.push(schoolData.principal_email);
          } catch (emailError) {
            console.error("Error sending principal invite:", emailError);
          }
        } catch (error) {
          console.error("Error processing school:", error);
        }
      }

      return new Response(
        JSON.stringify({
          schools: createdSchools,
          invites_sent: invitesSent,
          message: `Created ${createdSchools.length} schools, sent ${invitesSent.length} invites`,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get organization status
    if (action === "status" && req.method === "GET") {
      const orgId = url.searchParams.get("organization_id");
      if (!orgId) {
        return new Response(
          JSON.stringify({ error: "Missing organization_id" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: schools } = await supabaseAdmin
        .from("schools")
        .select("id, name, tenant_id, tenants(setup_status)")
        .eq("tenants.organization_id", orgId);

      return new Response(
        JSON.stringify({ schools: schools || [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in onboarding-group:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
};

serve(handler);
