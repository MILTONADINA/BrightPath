// Edge Function: WebAuthn Authentication Options
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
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

interface AuthRequest {
  email?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: AuthRequest = await req.json().catch(() => ({}));
    const { email } = body;

    // Generate authentication challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const challengeB64 = btoa(String.fromCharCode(...challenge));

    const rpId =
      Deno.env.get("WEBAUTHN_RP_ID") ||
      new URL(Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu")
        .hostname;

    // If email provided, get credentials for that user
    let allowCredentials: { id: string; type: string }[] = [];
    let userId: string | null = null;

    if (email) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", email.toLowerCase())
        .single();

      if (profile) {
        userId = profile.id;
        const { data: creds } = await supabase
          .from("webauthn_credentials")
          .select("credential_id")
          .eq("user_id", profile.id);

        allowCredentials =
          creds?.map((c) => ({
            id: c.credential_id,
            type: "public-key",
          })) || [];
      }
    }

    // Store challenge
    const challengeRecord = {
      challenge: challengeB64,
      type: "authentication",
      user_id: userId,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    if (userId) {
      await supabase.from("webauthn_challenges").upsert({
        ...challengeRecord,
        user_id: userId,
      });
    } else {
      // Store with temporary ID for discoverable credentials
      await supabase.from("webauthn_challenges").insert({
        ...challengeRecord,
        user_id: crypto.randomUUID(),
        temp_challenge: true,
      });
    }

    const options = {
      challenge: challengeB64,
      timeout: 60000,
      rpId,
      userVerification: "preferred",
      allowCredentials:
        allowCredentials.length > 0 ? allowCredentials : undefined,
    };

    return new Response(JSON.stringify({ options }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("WebAuthn authenticate error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate authentication options" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
