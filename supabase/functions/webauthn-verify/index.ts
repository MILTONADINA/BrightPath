// Edge Function: WebAuthn Verify Registration
//
// SECURITY (R6-01 sibling): registration validates the attestation ceremony
// before persisting a credential — it checks clientData.type === "webauthn.create",
// the server-issued challenge, the request origin, and the authenticator-data
// rpIdHash, and it stores the registered COSE public key + initial signCount so
// the authentication handler can later verify assertion signatures. A
// challenge-only check (the previous behaviour) is the same class of bypass as
// the auth handler: clientDataJSON is attacker-controlled. Fails closed.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import {
  ChallengeConsumptionError,
  consumeChallengeBeforeCommit,
} from "../_shared/webauthn-challenge-consumption.ts";
import {
  allowedWebAuthnOrigins,
  b64ToBytes,
  bytesEqual,
  decodeFirstCbor,
  expectedRpId,
  parseAuthenticatorData,
  sha256,
  timingSafeEqualStr,
  toB64Url,
} from "../_shared/webauthn.ts";

interface VerifyRequest {
  // Portal sends these top-level; we also accept the nested shape.
  credentialId?: string;
  clientDataJSON?: string;
  attestationObject?: string;
  rawId?: string;
  name?: string;
  credential?: {
    id: string;
    rawId?: string;
    response: {
      clientDataJSON: string;
      attestationObject: string;
    };
    type?: string;
  };
}

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json(req, { error: "Missing authorization header" }, 401);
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
      return json(req, { error: "Unauthorized" }, 401);
    }
    const { data: profile, error: profileError } = await serviceClient
      .from("profiles")
      .select("status")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      return json(req, { error: "Profile lookup unavailable" }, 503);
    }
    if (!profile || isDisabledProfileStatus(profile.status)) {
      return json(req, { error: "Account is not active" }, 403);
    }

    const body: VerifyRequest = await req.json();

    const credentialId = body.credentialId ?? body.credential?.id;
    const clientDataJSONB64 = body.clientDataJSON ??
      body.credential?.response?.clientDataJSON;
    const attestationObjectB64 = body.attestationObject ??
      body.credential?.response?.attestationObject;
    const name = body.name;

    if (!credentialId || !clientDataJSONB64 || !attestationObjectB64) {
      return json(req, { error: "Missing credential fields" }, 400);
    }

    // Verify challenge.
    const { data: challenge, error: challengeError } = await serviceClient
      .from("webauthn_challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("type", "registration")
      .maybeSingle();

    if (challengeError) {
      return json(req, { error: "Challenge lookup unavailable" }, 503);
    }
    if (!challenge || new Date(challenge.expires_at) < new Date()) {
      return json(req, { error: "Invalid or expired challenge" }, 400);
    }

    // ---- Validate clientDataJSON (ceremony type, challenge, origin) ----
    const clientDataBytes = b64ToBytes(clientDataJSONB64);
    let clientData: { type?: string; challenge?: string; origin?: string };
    try {
      clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
    } catch {
      return json(req, { error: "Malformed clientDataJSON" }, 400);
    }

    if (clientData.type !== "webauthn.create") {
      return json(req, { error: "Invalid ceremony type" }, 400);
    }

    if (
      !clientData.challenge ||
      !timingSafeEqualStr(
        toB64Url(clientData.challenge),
        toB64Url(challenge.challenge),
      )
    ) {
      return json(req, { error: "Challenge mismatch" }, 400);
    }

    const allowedOrigins = allowedWebAuthnOrigins();
    if (
      !clientData.origin ||
      !allowedOrigins.includes(clientData.origin.replace(/\/+$/, ""))
    ) {
      return json(req, { error: "Origin not allowed" }, 400);
    }

    // ---- Validate attestationObject authData (rpIdHash, UP, attested key) ----
    const attBytes = b64ToBytes(attestationObjectB64);
    let authData;
    try {
      const decoded = decodeFirstCbor(attBytes);
      if (!(decoded instanceof Map) || !decoded.has("authData")) {
        throw new Error("attestationObject missing authData");
      }
      authData = parseAuthenticatorData(decoded.get("authData") as Uint8Array);
    } catch {
      return json(req, { error: "Malformed attestationObject" }, 400);
    }

    const rpId = expectedRpId();
    const expectedRpIdHash = await sha256(rpId);
    if (!bytesEqual(authData.rpIdHash, expectedRpIdHash)) {
      return json(req, { error: "RP ID hash mismatch" }, 400);
    }
    if (!authData.userPresent) {
      return json(req, { error: "User presence flag not set" }, 400);
    }
    if (!authData.coseKey) {
      return json(
        req,
        { error: "Attestation has no attested credential data" },
        400,
      );
    }

    // Consume the exact verified challenge before storing the credential. A
    // failed storage commit leaves the ceremony safely consumed, so the client
    // must request a new challenge rather than replaying this one.
    let credentialInsert;
    try {
      credentialInsert = await consumeChallengeBeforeCommit(
        async () =>
          await serviceClient
            .from("webauthn_challenges")
            .delete()
            .eq("user_id", user.id)
            .eq("type", "registration")
            .eq("challenge", challenge.challenge)
            .select("user_id"),
        async () =>
          await serviceClient
            .from("webauthn_credentials")
            .insert({
              user_id: user.id,
              credential_id: credentialId,
              public_key: attestationObjectB64,
              name: name || "Passkey",
              counter: authData.signCount,
              created_at: new Date().toISOString(),
            }),
      );
    } catch (consumeError) {
      if (consumeError instanceof ChallengeConsumptionError) {
        return json(
          req,
          {
            error: consumeError.code === "challenge_already_consumed"
              ? "Challenge already consumed"
              : "Challenge consumption unavailable",
          },
          consumeError.code === "challenge_already_consumed" ? 409 : 503,
        );
      }
      throw consumeError;
    }
    const { error: credError } = credentialInsert;

    if (credError) {
      throw new Error(`Failed to store credential: ${credError.message}`);
    }

    return json(req, {
      success: true,
      message: "Passkey registered successfully",
    }, 200);
  } catch (error) {
    console.error("WebAuthn verify error:", error);
    return json(req, { error: "Verification failed" }, 500);
  }
});
