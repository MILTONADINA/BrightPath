// Edge Function: WebAuthn Verify Registration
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

interface VerifyRequest {
  credential: {
    id: string;
    rawId: string;
    response: {
      clientDataJSON: string;
      attestationObject: string;
    };
    type: string;
  };
  name?: string;
}

serve(async (req: Request) => {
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: VerifyRequest = await req.json();
    const { credential, name } = body;

    if (!credential) {
      return new Response(JSON.stringify({ error: "Missing credential" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Verify challenge
    const { data: challenge } = await supabase
      .from("webauthn_challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("type", "registration")
      .single();

    if (!challenge || new Date(challenge.expires_at) < new Date()) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired challenge" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Parse and verify clientDataJSON
    const clientData = JSON.parse(atob(credential.response.clientDataJSON));

    if (clientData.challenge !== challenge.challenge) {
      return new Response(JSON.stringify({ error: "Challenge mismatch" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Store credential
    const { error: credError } = await supabase
      .from("webauthn_credentials")
      .insert({
        user_id: user.id,
        credential_id: credential.id,
        public_key: credential.response.attestationObject,
        name: name || "Passkey",
        counter: 0,
        created_at: new Date().toISOString(),
      });

    if (credError) {
      throw new Error(`Failed to store credential: ${credError.message}`);
    }

    // Clean up challenge
    await supabase.from("webauthn_challenges").delete().eq("user_id", user.id);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Passkey registered successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("WebAuthn verify error:", error);
    return new Response(
      JSON.stringify({ error: "Verification failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
