// Edge Function: WebAuthn Authentication Options
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";

interface AuthRequest {
  email?: string;
  // The portal client (authenticateWithPasskey) sends the caller's profile id.
  userId?: string;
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
    const { email, userId: requestedUserId } = body;

    // Generate authentication challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const challengeB64 = btoa(String.fromCharCode(...challenge));

    const rpId =
      Deno.env.get("WEBAUTHN_RP_ID") ||
      new URL(Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu")
        .hostname;

    // Resolve the target profile from EITHER the login email OR the explicit
    // userId the portal client sends. Storing the challenge under the real
    // profile id is mandatory: webauthn-verify-auth looks it up via
    // storedCred.user_id, so a random/temp id can never be matched.
    let allowCredentials: { id: string; type: string }[] = [];
    let userId: string | null = null;

    if (email) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", email.toLowerCase())
        .single();
      if (profile) userId = profile.id;
    } else if (requestedUserId) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", requestedUserId)
        .single();
      if (profile) userId = profile.id;
    }

    if (userId) {
      const { data: creds } = await supabase
        .from("webauthn_credentials")
        .select("credential_id")
        .eq("user_id", userId);

      allowCredentials =
        creds?.map((c) => ({
          id: c.credential_id,
          type: "public-key",
        })) || [];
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

    // Wrap under `publicKey` so the emitted shape matches the client contract
    // (navigator.credentials.get expects CredentialRequestOptions.publicKey).
    return new Response(JSON.stringify({ options: { publicKey: options } }), {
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
