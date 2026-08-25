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
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import {
  ChallengeConsumptionError,
  consumeChallengeBeforeCommit,
} from "../_shared/webauthn-challenge-consumption.ts";
import {
  allowedWebAuthnOrigins,
  bytesEqual,
  decodeAttestationObjectB64,
  decodeClientDataJsonB64,
  expectedRpId,
  sha256,
  timingSafeEqualStr,
  toB64Url,
} from "../_shared/webauthn.ts";
import {
  completeRegistrationReceipt,
  findRegistrationReceipt,
  registeredCredentialDisposition,
  type RegistrationReceipt,
  RegistrationReceiptError,
  type RegistrationReceiptPayload,
  reserveRegistrationReceipt,
} from "./registration-receipt.ts";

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
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return json(req, { error: caller.error }, caller.status);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const user = { id: caller.userId };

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
    // ---- Validate clientDataJSON (ceremony type, challenge, origin) ----
    const parsedClientData = decodeClientDataJsonB64(clientDataJSONB64);
    if (!parsedClientData.ok) {
      return json(req, { error: "Malformed clientDataJSON" }, 400);
    }
    const clientData = parsedClientData.value.value;

    if (clientData.type !== "webauthn.create") {
      return json(req, { error: "Invalid ceremony type" }, 400);
    }

    if (!clientData.challenge) {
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
    const parsedAttestation = decodeAttestationObjectB64(
      attestationObjectB64,
    );
    if (!parsedAttestation.ok) {
      return json(req, { error: "Malformed attestationObject" }, 400);
    }
    const authData = parsedAttestation.value;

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

    const payload: RegistrationReceiptPayload = {
      kind: "webauthn_registration_v1",
      user_id: user.id,
      tenant_id: caller.tenantId,
      credential_id: credentialId,
      challenge: toB64Url(clientData.challenge),
      public_key: attestationObjectB64,
      counter: authData.signCount,
      name: name || "Passkey",
    };
    const liveChallengeMatches = Boolean(
      challenge && new Date(challenge.expires_at) >= new Date() &&
        timingSafeEqualStr(
          payload.challenge,
          toB64Url(challenge.challenge),
        ),
    );

    // An exact retry may arrive after the challenge was consumed and the
    // credential committed. Only a receipt that was durably reserved after the
    // original challenge validation authorizes that recovery path.
    let receipt: RegistrationReceipt | null;
    try {
      receipt = await findRegistrationReceipt({
        db: serviceClient,
        payload,
      });
      if (!receipt) {
        if (!liveChallengeMatches) {
          return json(req, { error: "Invalid or expired challenge" }, 400);
        }
        receipt = await reserveRegistrationReceipt({
          db: serviceClient,
          payload,
        });
      }
    } catch (receiptError) {
      if (receiptError instanceof RegistrationReceiptError) {
        return json(
          req,
          { error: receiptError.message },
          receiptError.code === "unavailable" ? 503 : 409,
        );
      }
      throw receiptError;
    }

    const priorCredential = await registeredCredentialDisposition({
      db: serviceClient,
      payload,
    });
    if (priorCredential === "conflict") {
      return json(req, { error: "Credential is already registered" }, 409);
    }
    if (priorCredential === "exact") {
      await completeRegistrationReceipt({ db: serviceClient, receipt });
      return json(req, {
        success: true,
        recovered: true,
        message: "Passkey registered successfully",
      }, 200);
    }

    // Consume the exact challenge before the first storage attempt. A pending
    // immutable receipt lets the identical request resume after an ambiguous
    // commit without authorizing a changed credential or a new ceremony.
    let credentialInsert;
    try {
      const insertCredential = async () =>
        await serviceClient
          .from("webauthn_credentials")
          .insert({
            user_id: payload.user_id,
            tenant_id: payload.tenant_id,
            credential_id: payload.credential_id,
            public_key: payload.public_key,
            name: payload.name,
            counter: payload.counter,
            created_at: new Date().toISOString(),
          });
      credentialInsert = liveChallengeMatches
        ? await consumeChallengeBeforeCommit(
          async () =>
            await serviceClient
              .from("webauthn_challenges")
              .delete()
              .eq("user_id", user.id)
              .eq("type", "registration")
              .eq("challenge", challenge.challenge)
              .select("user_id"),
          insertCredential,
        )
        : await insertCredential();
    } catch (consumeError) {
      if (consumeError instanceof ChallengeConsumptionError) {
        const concurrentCredential = await registeredCredentialDisposition({
          db: serviceClient,
          payload,
        });
        if (concurrentCredential === "exact") {
          await completeRegistrationReceipt({ db: serviceClient, receipt });
          return json(req, {
            success: true,
            recovered: true,
            message: "Passkey registered successfully",
          }, 200);
        }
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
      const committedCredential = await registeredCredentialDisposition({
        db: serviceClient,
        payload,
      });
      if (committedCredential !== "exact") {
        return json(req, { error: "Credential storage unavailable" }, 503);
      }
    }

    await completeRegistrationReceipt({ db: serviceClient, receipt });

    return json(req, {
      success: true,
      message: "Passkey registered successfully",
    }, 200);
  } catch (error) {
    console.error("WebAuthn verify error:", error);
    if (error instanceof RegistrationReceiptError) {
      return json(
        req,
        { error: error.message },
        error.code === "unavailable" ? 503 : 409,
      );
    }
    return json(req, { error: "Verification failed" }, 500);
  }
});
