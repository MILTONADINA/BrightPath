// Edge Function: WebAuthn Registration Options
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import { persistRegistrationChallenge } from "./persist-challenge.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authClient = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const { data: profile, error: profileError } = await serviceClient
      .from("profiles")
      .select("status")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      return new Response(
        JSON.stringify({ error: "Profile lookup unavailable" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    if (!profile || isDisabledProfileStatus(profile.status)) {
      return new Response(JSON.stringify({ error: "Account is not active" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Generate registration challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const challengeB64 = btoa(String.fromCharCode(...challenge));

    // Confirm persistence BEFORE returning options. supabase-js resolves DB
    // failures as `{ error }`; returning an unpersisted challenge makes the
    // authenticator ceremony succeed locally but verification always dead-end.
    await persistRegistrationChallenge(serviceClient, {
      user_id: user.id,
      challenge: challengeB64,
      type: "registration",
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 min
    });

    // Get existing credentials to exclude
    const { data: existingCreds, error: credentialsError } = await serviceClient
      .from("webauthn_credentials")
      .select("credential_id")
      .eq("user_id", user.id);
    if (credentialsError) {
      return new Response(
        JSON.stringify({ error: "Credential lookup unavailable" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const rpName = Deno.env.get("WEBAUTHN_RP_NAME") || "BrightPath";
    const rpId = Deno.env.get("WEBAUTHN_RP_ID") ||
      new URL(Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu")
        .hostname;

    const options = {
      challenge: challengeB64,
      rp: {
        name: rpName,
        id: rpId,
      },
      user: {
        id: btoa(user.id),
        name: user.email,
        displayName: user.email?.split("@")[0] || "User",
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" }, // ES256
        { alg: -257, type: "public-key" }, // RS256
      ],
      timeout: 60000,
      attestation: "none",
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "preferred",
        residentKey: "preferred",
      },
      excludeCredentials: existingCreds?.map((c) => ({
        id: c.credential_id,
        type: "public-key",
      })) || [],
    };

    // Wrap under `publicKey` so the emitted shape matches the client contract
    // (navigator.credentials.create expects CredentialCreationOptions.publicKey).
    return new Response(JSON.stringify({ options: { publicKey: options } }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("WebAuthn register error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate registration options" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
