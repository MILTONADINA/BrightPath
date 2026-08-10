// Compatibility edge endpoint for the canonical NestJS onboarding workflow.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  OnboardingProxyValidationError,
  proxyStandaloneOnboarding,
  type StandaloneOnboardingRequest,
} from "./canonical-proxy.ts";

type AuthResult = {
  user: { id: string; email?: string | null } | null;
  error: unknown;
};

type HandlerDependencies = {
  getEnv?: (name: string) => string | undefined;
  authenticate?: (
    authorization: string,
    supabaseUrl: string,
    anonKey: string,
  ) => Promise<AuthResult>;
  proxy?: typeof proxyStandaloneOnboarding;
  signal?: AbortSignal;
};

const JSON_TYPE = "application/json";
const SCHOOL_TYPES = new Set([
  "primary",
  "secondary",
  "mixed",
  "nursery",
  "tvet",
  "university",
]);

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": JSON_TYPE,
    },
  });
}

export async function handleStandaloneOnboarding(
  req: Request,
  dependencies: HandlerDependencies = {},
): Promise<Response> {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, origin);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return jsonResponse({ error: "Missing authorization header" }, 401, origin);
  }

  const getEnv = dependencies.getEnv ?? Deno.env.get.bind(Deno.env);
  const supabaseUrl = getEnv("SUPABASE_URL");
  const supabaseAnonKey = getEnv("SUPABASE_ANON_KEY") ??
    getEnv("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Standalone onboarding auth is not configured");
    return jsonResponse({ error: "Onboarding unavailable" }, 503, origin);
  }

  const authenticate = dependencies.authenticate ??
    (async (authorization: string, url: string, anonKey: string) => {
      const authClient = createClient(url, anonKey, {
        global: { headers: { Authorization: authorization } },
      });
      const { data, error } = await authClient.auth.getUser();
      return { user: data.user, error };
    });
  const { user, error: authError } = await authenticate(
    authHeader,
    supabaseUrl,
    supabaseAnonKey,
  );
  if (authError || !user?.email) {
    return jsonResponse({ error: "Unauthorized" }, 401, origin);
  }

  let body: StandaloneOnboardingRequest;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400, origin);
  }

  if (
    !body.school_name?.trim() ||
    !body.country?.trim() ||
    !body.admin_name?.trim() ||
    !SCHOOL_TYPES.has(body.school_type)
  ) {
    return jsonResponse(
      { error: "Missing or invalid required fields" },
      400,
      origin,
    );
  }

  const backendUrl = getEnv("BACKEND_URL");
  if (!backendUrl) {
    console.error("Standalone onboarding BACKEND_URL is not configured");
    return jsonResponse({ error: "Onboarding unavailable" }, 503, origin);
  }

  try {
    const canonical = await (dependencies.proxy ?? proxyStandaloneOnboarding)({
      backendUrl,
      authorization: authHeader,
      userId: user.id,
      authenticatedEmail: user.email,
      request: body,
      signal: dependencies.signal ?? AbortSignal.timeout(20_000),
    });
    return new Response(JSON.stringify(canonical.body), {
      status: canonical.status,
      headers: {
        ...corsHeaders(origin),
        "Content-Type": canonical.contentType,
      },
    });
  } catch (error) {
    if (error instanceof OnboardingProxyValidationError) {
      return jsonResponse({ error: error.message }, 400, origin);
    }
    console.error(
      "Canonical standalone onboarding unavailable:",
      error instanceof Error ? error.message : String(error),
    );
    return jsonResponse(
      { error: "Onboarding service unavailable" },
      502,
      origin,
    );
  }
}

if (import.meta.main) {
  serve(handleStandaloneOnboarding);
}
