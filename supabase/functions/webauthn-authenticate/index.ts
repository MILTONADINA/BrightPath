// Edge Function: WebAuthn Authentication Options
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";

interface AuthRequest {
  email?: string;
  // The portal client (authenticateWithPasskey) sends the caller's profile id.
  userId?: string;
}

const handleWebauthnAuthenticate = async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: AuthRequest = await req.json().catch(() => ({}));
    const { email, userId: requestedUserId } = body;
    if (!email && !requestedUserId) {
      return new Response(
        JSON.stringify({
          error: "Email or userId is required for passkey login",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Generate authentication challenge
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const challengeB64 = btoa(String.fromCharCode(...challenge));

    const rpId = Deno.env.get("WEBAUTHN_RP_ID") ||
      new URL(Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu")
        .hostname;

    // Resolve the target profile from EITHER the login email OR the explicit
    // userId the portal client sends. Storing the challenge under the real
    // profile id is mandatory: webauthn-verify-auth looks it up via
    // storedCred.user_id, so a random/temp id can never be matched.
    let allowCredentials: { id: string; type: string }[] = [];
    let userId: string | null = null;

    if (email) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, status")
        .eq("email", email.toLowerCase())
        .maybeSingle();
      if (profileError) throw profileError;
      if (profile && isDisabledProfileStatus(profile.status)) {
        return new Response(
          JSON.stringify({ error: "Account is not active" }),
          {
            status: 403,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (profile) userId = profile.id;
    } else if (requestedUserId) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, status")
        .eq("id", requestedUserId)
        .maybeSingle();
      if (profileError) throw profileError;
      if (profile && isDisabledProfileStatus(profile.status)) {
        return new Response(
          JSON.stringify({ error: "Account is not active" }),
          {
            status: 403,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (profile) userId = profile.id;
    }

    if (userId) {
      const { data: creds, error: credentialsError } = await supabase
        .from("webauthn_credentials")
        .select("credential_id")
        .eq("user_id", userId);
      if (credentialsError) throw credentialsError;

      allowCredentials = creds?.map((c) => ({
        id: c.credential_id,
        type: "public-key",
      })) || [];
    }

    // Store challenge. MUST be confirmed-persisted before we return options:
    // webauthn-verify-auth verifies the assertion against this stored row, so
    // a 200 over an unpersisted challenge hands the client credential options
    // that can NEVER verify. persistAuthChallenge throws on a failed write so
    // the catch below returns 500 instead.
    const challengeRecord = {
      challenge: challengeB64,
      type: "authentication",
      user_id: userId,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    await persistAuthChallenge(supabase, challengeRecord, userId);

    const options = {
      challenge: challengeB64,
      timeout: 60000,
      rpId,
      userVerification: "preferred",
      allowCredentials: allowCredentials.length > 0
        ? allowCredentials
        : undefined,
    };

    // Wrap under `publicKey` so the emitted shape matches the client contract
    // (navigator.credentials.get expects CredentialRequestOptions.publicKey).
    return new Response(JSON.stringify({ options: { publicKey: options } }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("WebAuthn authenticate error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to generate authentication options" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
};

// Only bind the HTTP listener when run as the function entrypoint. Importing
// persistAuthChallenge in tests must not bind 0.0.0.0:8000: sibling test
// imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
  serve(handleWebauthnAuthenticate);
}

// Persist the issued challenge, CONFIRMING the write landed.
// supabase-js RESOLVES with { error } and never throws, so the original
// unchecked upsert/insert could silently fail while the handler still
// returned 200 with credential-request options — webauthn-verify-auth then
// finds no stored challenge and the assertion can never verify (passkey
// login dead with no visible cause). Throw on a failed write so the
// handler's catch returns 500 and the client retries; re-issuing is safe:
// the known-user upsert is idempotent on the (user_id, type) primary key
// (migration 20260620130000), and discoverable-path rows are keyed by a
// fresh random uuid.
export async function persistAuthChallenge(
  supabase: { from(table: string): any },
  challengeRecord: {
    challenge: string;
    type: string;
    user_id: string | null;
    expires_at: string;
  },
  userId: string | null,
): Promise<void> {
  if (!userId) {
    // verify-auth resolves challenges only by the credential owner's user_id.
    // A random temporary id can never match that lookup, so returning options
    // here creates a ceremony guaranteed to fail. Require an identifier until a
    // signed discoverable-challenge lookup protocol exists.
    throw new Error("WebAuthn authentication requires a resolved user");
  }
  const { error } = await supabase.from("webauthn_challenges").upsert({
    ...challengeRecord,
    user_id: userId,
  });
  if (error) {
    throw new Error(
      `webauthn_challenges upsert failed for user ${userId}: ${
        error.message ?? String(error)
      }`,
    );
  }
}
