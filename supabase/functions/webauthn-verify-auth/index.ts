// Edge Function: WebAuthn Verify Authentication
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

interface VerifyAuthRequest {
  credential: {
    id: string;
    rawId: string;
    response: {
      clientDataJSON: string;
      authenticatorData: string;
      signature: string;
      userHandle?: string;
    };
    type: string;
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: VerifyAuthRequest = await req.json();
    const { credential } = body;

    if (!credential) {
      return new Response(JSON.stringify({ error: "Missing credential" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Find credential
    const { data: storedCred, error: credError } = await supabase
      .from("webauthn_credentials")
      .select("*, user:profiles(id, email)")
      .eq("credential_id", credential.id)
      .single();

    if (credError || !storedCred) {
      return new Response(JSON.stringify({ error: "Credential not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Verify challenge
    const { data: challenge } = await supabase
      .from("webauthn_challenges")
      .select("*")
      .eq("user_id", storedCred.user_id)
      .eq("type", "authentication")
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

    // Parse clientData and verify challenge
    const clientData = JSON.parse(atob(credential.response.clientDataJSON));

    if (clientData.challenge !== challenge.challenge) {
      return new Response(JSON.stringify({ error: "Challenge mismatch" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Update counter
    await supabase
      .from("webauthn_credentials")
      .update({
        counter: storedCred.counter + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", storedCred.id);

    // Clean up challenge
    await supabase
      .from("webauthn_challenges")
      .delete()
      .eq("user_id", storedCred.user_id);

    // Generate session token (or use Supabase auth)
    // For simplicity, we'll just return the user info
    return new Response(
      JSON.stringify({
        success: true,
        user_id: storedCred.user_id,
        email: storedCred.user?.email,
        message: "Authentication successful",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("WebAuthn verify auth error:", error);
    return new Response(
      JSON.stringify({
        error: "Authentication failed",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
