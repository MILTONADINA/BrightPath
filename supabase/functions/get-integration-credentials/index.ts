// Edge Function: Get Integration Credentials
//
// Returns NON-SECRET integration settings for the caller's own tenant.
//
// SECURITY (F1193): this function used to decrypt and return the stored
// provider secrets (M-Pesa consumer_secret/passkey, SMS/WhatsApp api_key, SMTP
// password) whenever the caller omitted `masked`, which defaulted to false.
// Provider secrets are WRITE-ONLY in the canonical NestJS settings path
// (GET /settings/integrations/* exposes only an is_configured flag), so this URL
// was a parallel exfiltration channel. It now returns the same redacted
// projection: secrets are dropped, `is_configured` is reported, and no
// decryption happens anywhere in this function.
//
// SECURITY (F1194): the caller gate used to be "valid JWT + a role row exists",
// which admitted suspended/archived/disabled accounts and sessions killed by
// lockout or sign-out-everywhere, because those controls deliberately keep the
// user's role rows. authorizeCredentialCaller enforces profiles.status, the
// lockout window and the user_sessions revocation state, exactly as NestJS's
// SupabaseStrategy does for API callers, and distinguishes lookup outages (503)
// from an inactive account (401).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeCredentialCaller } from "../store-integration-credentials/caller-auth.ts";
import { safeCredentialView, TABLE_MAP } from "./credential-view.ts";

interface RequestBody {
  type: "mpesa" | "sms" | "whatsapp" | "email";
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const caller = await authorizeCredentialCaller(supabase, authHeader);
    if (!caller.ok) {
      console.warn(
        `Rejected integration-credentials read: status=${caller.status} reason=${caller.error}`,
      );
      return json({ success: false, error: caller.error }, caller.status);
    }

    const body: RequestBody = await req.json();
    const { type } = body;

    const tableName = TABLE_MAP[type];
    if (!tableName) {
      throw new Error(`Unknown integration type: ${type}`);
    }

    const { data, error } = await supabase
      .from(tableName)
      .select("*")
      .eq("tenant_id", caller.tenantId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    // A genuinely unconfigured integration is still reported as null (not an
    // error, not an empty object) so the settings screen can render "not set up".
    return json(
      { success: true, credentials: safeCredentialView(type, data) },
      200,
    );
  } catch (error) {
    console.error("Get credentials error:", error);
    return json({ success: false, error: "Internal server error" }, 500);
  }
});
