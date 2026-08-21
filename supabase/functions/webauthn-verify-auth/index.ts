// Edge Function: WebAuthn Verify Authentication
//
// SECURITY (R6-01): this handler performs a FULL WebAuthn assertion
// verification — it cryptographically verifies the signature over
// authenticatorData || SHA-256(clientDataJSON) against the credential's
// registered public key, checks clientData.type, challenge, origin, the
// authenticator-data rpIdHash, user-presence, and signCount (clone) regression.
// Without the signature check, clientDataJSON is fully attacker-controlled and
// anyone could authenticate as any user by email. Everything below fails closed.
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
  expectedRpId,
  parseAuthenticatorData,
  sha256,
  timingSafeEqualStr,
  toB64Url,
  verifyAssertionSignature,
} from "../_shared/webauthn.ts";

interface VerifyAuthRequest {
  // The portal client sends these top-level; we also accept the nested shape.
  credentialId?: string;
  clientDataJSON?: string;
  authenticatorData?: string;
  signature?: string;
  userHandle?: string;
  credential?: {
    id: string;
    rawId?: string;
    response: {
      clientDataJSON: string;
      authenticatorData: string;
      signature: string;
      userHandle?: string;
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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: VerifyAuthRequest = await req.json();

    // Normalize the request shape (top-level fields or nested credential.response).
    const credentialId = body.credentialId ?? body.credential?.id;
    const clientDataJSONB64 = body.clientDataJSON ??
      body.credential?.response?.clientDataJSON;
    const authenticatorDataB64 = body.authenticatorData ??
      body.credential?.response?.authenticatorData;
    const signatureB64 = body.signature ?? body.credential?.response?.signature;

    if (
      !credentialId || !clientDataJSONB64 || !authenticatorDataB64 ||
      !signatureB64
    ) {
      return json(req, { error: "Missing credential assertion fields" }, 400);
    }

    // Find credential (and its registered public key + signCount).
    const { data: storedCred, error: credError } = await supabase
      .from("webauthn_credentials")
      .select("*, user:profiles(id, email, status)")
      .eq("credential_id", credentialId)
      .single();

    if (credError) {
      return json(req, { error: "Credential lookup unavailable" }, 503);
    }
    if (!storedCred) {
      return json(req, { error: "Credential not found" }, 404);
    }
    if (isDisabledProfileStatus(storedCred.user?.status)) {
      return json(req, { error: "Account is not active" }, 403);
    }
    if (!storedCred.public_key) {
      return json(
        req,
        { error: "Credential has no registered public key" },
        400,
      );
    }

    // Look up the active authentication challenge for this credential's user.
    const { data: challenge, error: challengeError } = await supabase
      .from("webauthn_challenges")
      .select("*")
      .eq("user_id", storedCred.user_id)
      .eq("type", "authentication")
      .maybeSingle();

    if (challengeError) {
      return json(req, { error: "Challenge lookup unavailable" }, 503);
    }
    if (!challenge || new Date(challenge.expires_at) < new Date()) {
      return json(req, { error: "Invalid or expired challenge" }, 400);
    }

    // ---- Parse + validate clientDataJSON ----
    const clientDataBytes = b64ToBytes(clientDataJSONB64);
    let clientData: { type?: string; challenge?: string; origin?: string };
    try {
      clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
    } catch {
      return json(req, { error: "Malformed clientDataJSON" }, 400);
    }

    // type MUST be webauthn.get for an authentication ceremony.
    if (clientData.type !== "webauthn.get") {
      return json(req, { error: "Invalid ceremony type" }, 400);
    }

    // Challenge MUST match the server-issued challenge (compare normalized b64url).
    if (
      !clientData.challenge ||
      !timingSafeEqualStr(
        toB64Url(clientData.challenge),
        toB64Url(challenge.challenge),
      )
    ) {
      return json(req, { error: "Challenge mismatch" }, 400);
    }

    // Origin MUST be in the allowlist.
    const allowedOrigins = allowedWebAuthnOrigins();
    if (
      !clientData.origin ||
      !allowedOrigins.includes(clientData.origin.replace(/\/+$/, ""))
    ) {
      return json(req, { error: "Origin not allowed" }, 400);
    }

    // ---- Parse + validate authenticatorData ----
    const authDataBytes = b64ToBytes(authenticatorDataB64);
    const authData = parseAuthenticatorData(authDataBytes);

    // rpIdHash MUST equal SHA-256(rpId).
    const rpId = expectedRpId();
    const expectedRpIdHash = await sha256(rpId);
    if (!bytesEqual(authData.rpIdHash, expectedRpIdHash)) {
      return json(req, { error: "RP ID hash mismatch" }, 400);
    }

    // User MUST be present.
    if (!authData.userPresent) {
      return json(req, { error: "User presence flag not set" }, 400);
    }

    // ---- Cryptographic signature verification (the core fix) ----
    let signatureValid = false;
    try {
      signatureValid = await verifyAssertionSignature({
        storedPublicKeyB64: storedCred.public_key,
        authenticatorData: authDataBytes,
        clientDataJSONBytes: clientDataBytes,
        signature: b64ToBytes(signatureB64),
      });
    } catch (e) {
      console.error("WebAuthn signature verification error:", e);
      signatureValid = false;
    }

    if (!signatureValid) {
      return json(req, { error: "Signature verification failed" }, 401);
    }

    // ---- Clone / replay detection via signCount regression ----
    // Per spec: if both stored and new counters are non-zero and the new value
    // is <= stored, the authenticator may be cloned — reject.
    const storedCounter = Number(storedCred.counter ?? 0);
    const newCounter = authData.signCount;
    if ((storedCounter > 0 || newCounter > 0) && newCounter <= storedCounter) {
      return json(req, {
        error: "Authenticator counter regression (possible clone)",
      }, 401);
    }

    // Consume the exact verified challenge before advancing the counter. This
    // makes challenge use and concurrent assertions single-winner even when the
    // subsequent credential write fails: the caller must begin a fresh ceremony.
    let counterUpdate;
    try {
      counterUpdate = await consumeChallengeBeforeCommit(
        async () =>
          await supabase
            .from("webauthn_challenges")
            .delete()
            .eq("user_id", storedCred.user_id)
            .eq("type", "authentication")
            .eq("challenge", challenge.challenge)
            .select("user_id"),
        async () =>
          await supabase
            .from("webauthn_credentials")
            .update({
              counter: newCounter,
              last_used_at: new Date().toISOString(),
            })
            .eq("id", storedCred.id)
            .eq("counter", storedCounter)
            .select("id"),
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
    const { data: updated, error: updErr } = counterUpdate;

    if (updErr) {
      return json(req, { error: "Credential update unavailable" }, 503);
    }
    if (!updated || updated.length === 0) {
      // Another concurrent assertion already advanced the counter — reject.
      return json(req, { error: "Concurrent assertion detected" }, 409);
    }

    return json(
      req,
      {
        success: true,
        user_id: storedCred.user_id,
        userId: storedCred.user_id,
        email: storedCred.user?.email,
        message: "Authentication successful",
      },
      200,
    );
  } catch (error) {
    console.error("WebAuthn verify auth error:", error);
    return json(req, { error: "Authentication failed" }, 500);
  }
});
