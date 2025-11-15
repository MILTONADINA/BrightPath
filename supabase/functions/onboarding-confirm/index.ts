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
    const url = new URL(req.url);
    const token = url.searchParams.get("token");

    if (!token) {
      return new Response("Missing token", { status: 400 });
    }

    // Create service role client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Validate token and get intent
    const { data: intent, error: intentError } = await supabaseAdmin
      .from("signup_intents")
      .select("*")
      .eq("token", token)
      .eq("status", "pending")
      .single();

    if (intentError || !intent) {
      console.error("Invalid or expired token:", intentError);
      return new Response(
        `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Invalid Link</title>
            <style>
              body { font-family: -apple-system, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #FAFAFA; }
              .container { background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); text-align: center; max-width: 500px; }
              h1 { color: #DC2626; margin: 0 0 16px; }
              p { color: #69717D; line-height: 1.6; }
              a { color: #0F766E; text-decoration: none; font-weight: 600; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>❌ Invalid or Expired Link</h1>
              <p>This confirmation link is invalid or has already been used.</p>
              <p><a href="${Deno.env.get("SUPABASE_URL")}/auth">Return to Login</a></p>
            </div>
          </body>
        </html>
        `,
        { status: 400, headers: { "Content-Type": "text/html" } }
      );
    }

    // Check expiration
    if (new Date(intent.expires_at) < new Date()) {
      await supabaseAdmin
        .from("signup_intents")
        .update({ status: "expired" })
        .eq("id", intent.id);

      return new Response(
        `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Link Expired</title>
            <style>
              body { font-family: -apple-system, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #FAFAFA; }
              .container { background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); text-align: center; max-width: 500px; }
              h1 { color: #D97706; margin: 0 0 16px; }
              p { color: #69717D; line-height: 1.6; }
              a { color: #0F766E; text-decoration: none; font-weight: 600; }
            </style>
          </head>
          <body>
            <div class="container">
              <h1>⏰ Link Expired</h1>
              <p>This confirmation link has expired. Please request a new one.</p>
              <p><a href="${Deno.env.get("SUPABASE_URL")}/auth">Return to Signup</a></p>
            </div>
          </body>
        </html>
        `,
        { status: 400, headers: { "Content-Type": "text/html" } }
      );
    }

    // Create auth user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: intent.email,
      password: intent.password_hash,
      email_confirm: true,
      user_metadata: {
        full_name: intent.full_name,
        onboarding_choice: intent.choice,
        intent_id: intent.id,
      },
    });

    if (authError || !authData.user) {
      console.error("Error creating user:", authError);
      return new Response(
        JSON.stringify({ error: "Failed to create user account" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Mark intent as confirmed
    await supabaseAdmin
      .from("signup_intents")
      .update({ status: "confirmed" })
      .eq("id", intent.id);

    // Call initialize function for standalone
    if (intent.choice === "standalone") {
      const { error: initError } = await supabaseAdmin.rpc(
        "initialize_tenant_post_confirmation",
        {
          p_intent_id: intent.id,
          p_user_id: authData.user.id,
        }
      );

      if (initError) {
        console.error("Error initializing tenant:", initError);
      }

      // Initialize owner onboarding
      const { error: onboardingError } = await supabaseAdmin
        .from("onboarding_state")
        .insert({
          user_id: authData.user.id,
          tenant_id: (await supabaseAdmin
            .from("profiles")
            .select("tenant_id")
            .eq("id", authData.user.id)
            .single()).data?.tenant_id,
          persona: 'owner',
          current_step: 0,
          total_steps: 9,
          completed_steps: [],
          skipped_steps: [],
          metadata: { intent_id: intent.id }
        });

      if (onboardingError) {
        console.error("Error creating onboarding state:", onboardingError);
      }
    } else {
      // For group, just create basic profile
      await supabaseAdmin.from("profiles").insert({
        id: authData.user.id,
        full_name: intent.full_name,
        email: intent.email,
      });

      // Initialize end user onboarding
      const { error: onboardingError } = await supabaseAdmin
        .from("onboarding_state")
        .insert({
          user_id: authData.user.id,
          tenant_id: null,
          persona: 'end_user',
          current_step: 0,
          total_steps: 6,
          completed_steps: [],
          skipped_steps: [],
          metadata: { intent_id: intent.id }
        });

      if (onboardingError) {
        console.error("Error creating onboarding state:", onboardingError);
      }
    }

    // Generate session for auto-login
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: intent.email,
    });

    if (linkError || !linkData) {
      console.error("Error generating magic link:", linkError);
      // Fallback: redirect to login
      return Response.redirect(`${Deno.env.get("SUPABASE_URL")}/auth`, 302);
    }

    // Redirect using the generated action link
    return Response.redirect(linkData.properties.action_link, 302);
  } catch (error) {
    console.error("Error in onboarding-confirm:", error);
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
