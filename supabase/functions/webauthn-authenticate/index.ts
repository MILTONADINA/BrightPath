// Edge Function: WebAuthn Authentication Options
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { IdentifierRateLimitError } from "../_shared/identifier-rate-limit.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import {
  normalizedPasskeyIdentifier,
  reserveAuthenticationCeremony,
} from "./authentication-ceremony.ts";

interface AuthRequest {
  email?: unknown;
  userId?: unknown;
}

interface AuthenticateDependencies {
  // deno-lint-ignore no-explicit-any
  createClient: (url: string, key: string) => any;
  now: () => number;
  randomUuid: () => string;
}

const DEFAULT_DEPENDENCIES: AuthenticateDependencies = {
  createClient,
  now: () => Date.now(),
  randomUuid: () => crypto.randomUUID(),
};

function json(req: Request, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}

function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function handleWebauthnAuthenticate(
  req: Request,
  dependencies: AuthenticateDependencies = DEFAULT_DEPENDENCIES,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }
  if (req.method !== "POST") {
    return json(req, { error: "Method Not Allowed" }, 405);
  }

  try {
    const body: AuthRequest = await req.json().catch(() => ({}));
    const identifier = normalizedPasskeyIdentifier(body);
    if (!identifier) {
      return json(req, { error: "Email or userId is required" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = dependencies.createClient(
      supabaseUrl,
      supabaseServiceKey,
    );

    // Unknown, disabled, and passkey-less identifiers deliberately produce the
    // same successful public shape. Only dependency failures are distinct.
    let profile: { id: string; status?: unknown } | null = null;
    if (identifier.startsWith("email:")) {
      const result = await supabase
        .from("profiles")
        .select("id, status")
        .eq("email", identifier.slice("email:".length))
        .maybeSingle();
      if (result.error) throw result.error;
      profile = result.data;
    } else {
      const result = await supabase
        .from("profiles")
        .select("id, status")
        .eq("id", identifier.slice("user:".length))
        .maybeSingle();
      if (result.error) throw result.error;
      profile = result.data;
    }
    const activeProfile = profile && !isDisabledProfileStatus(profile.status)
      ? profile
      : null;

    let allowCredentials: Array<{ id: string; type: "public-key" }> = [];
    if (activeProfile) {
      const credentials = await supabase
        .from("webauthn_credentials")
        .select("credential_id")
        .eq("user_id", activeProfile.id);
      if (credentials.error) throw credentials.error;
      allowCredentials = (credentials.data ?? [])
        .filter((row: { credential_id?: unknown }) =>
          typeof row.credential_id === "string" && row.credential_id.length > 0
        )
        .map((row: { credential_id: string }) => ({
          id: row.credential_id,
          type: "public-key" as const,
        }));
    }

    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const challengeB64 = btoa(String.fromCharCode(...challenge));
    const nowMs = dependencies.now();
    const ceremonyId = dependencies.randomUuid();
    const reservation = await reserveAuthenticationCeremony({
      db: supabase,
      identifier,
      clientIp: clientIp(req),
      userId: activeProfile?.id ?? null,
      ceremonyId,
      challenge: challengeB64,
      expiresAt: new Date(nowMs + 5 * 60 * 1000).toISOString(),
      nowMs,
    });
    if (!reservation.allowed) {
      return json(
        req,
        { error: "Too many passkey attempts. Please try again later." },
        429,
      );
    }

    const rpId = Deno.env.get("WEBAUTHN_RP_ID") ||
      new URL(Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu")
        .hostname;
    return json(req, {
      ceremonyId: reservation.value,
      options: {
        publicKey: {
          challenge: challengeB64,
          timeout: 60000,
          rpId,
          userVerification: "preferred",
          // Keep the key present for the uniform pre-login response contract.
          allowCredentials,
        },
      },
    }, 200);
  } catch (error) {
    console.error("WebAuthn authenticate error:", error);
    const unavailable = error instanceof IdentifierRateLimitError;
    return json(
      req,
      {
        error: unavailable
          ? "Passkey rate limit is temporarily unavailable"
          : "Failed to generate authentication options",
      },
      503,
    );
  }
}

if (import.meta.main) serve((req) => handleWebauthnAuthenticate(req));
