// Edge Function: Get Integration Credentials
// Reads and decrypts stored credentials for integrations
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
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  };
};

// ---------------------------------------------------------------------------
// AES-256-GCM decryption helper
// ---------------------------------------------------------------------------

function getEncryptionKey(): string {
  const key = Deno.env.get("ENCRYPTION_KEY");
  if (!key || key.length < 32) {
    throw new Error("ENCRYPTION_KEY must be set and at least 32 characters");
  }
  return key;
}

async function decrypt(encoded: string, key: string): Promise<string> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const combined = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key).slice(0, 32),
    "AES-GCM",
    false,
    ["decrypt"]
  );
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    keyMaterial,
    ciphertext
  );
  return decoder.decode(plaintext);
}

// Sensitive fields that need decryption per integration type
const SENSITIVE_FIELDS: Record<string, string[]> = {
  mpesa: ["consumer_secret", "passkey"],
  sms: ["api_key"],
  whatsapp: ["access_token"],
  email: ["smtp_password"],
};

const TABLE_MAP: Record<string, string> = {
  mpesa: "mpesa_settings",
  sms: "sms_settings",
  whatsapp: "whatsapp_settings",
  email: "email_settings",
};

interface RequestBody {
  type: "mpesa" | "sms" | "whatsapp" | "email";
  /** If true, return credentials with sensitive fields masked (default: false) */
  masked?: boolean;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization");
    }

    const encryptionKey = getEncryptionKey();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth header
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Invalid authorization");
    }

    // Get tenant_id from user profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile?.tenant_id) {
      throw new Error("No tenant found");
    }

    // SECURITY: integration credentials (payment gateways, SMS, etc.) are
    // returned DECRYPTED. Only org admins/owners may read them — a plain tenant
    // member (teacher/student/parent) must not. Was: any authenticated member.
    const ADMIN_ROLES = [
      "owner",
      "school_owner",
      "org_admin",
      "admin",
      "school_admin",
      "platform_admin",
    ];
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", profile.tenant_id);
    const isAdmin = (callerRoles ?? []).some((r) =>
      ADMIN_ROLES.includes(String(r.role).toLowerCase())
    );
    if (!isAdmin) {
      console.warn(
        `Forbidden integration-credentials read: user=${user.id} tenant=${profile.tenant_id}`,
      );
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const body: RequestBody = await req.json();
    const { type, masked = false } = body;

    const tableName = TABLE_MAP[type];
    if (!tableName) {
      throw new Error(`Unknown integration type: ${type}`);
    }

    const { data, error } = await supabase
      .from(tableName)
      .select("*")
      .eq("tenant_id", profile.tenant_id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return new Response(
        JSON.stringify({ success: true, credentials: null }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Decrypt sensitive fields
    const sensitiveFields = SENSITIVE_FIELDS[type] || [];
    const decrypted = { ...data };

    for (const field of sensitiveFields) {
      if (decrypted[field] && typeof decrypted[field] === "string") {
        try {
          const decryptedValue = await decrypt(decrypted[field], encryptionKey);
          decrypted[field] = masked
            ? `${"*".repeat(Math.min(decryptedValue.length, 8))}...`
            : decryptedValue;
        } catch {
          // Field may not be encrypted (legacy data) — leave as-is if masked,
          // otherwise return it raw (it was stored in plaintext before encryption was added)
          if (masked) {
            decrypted[field] = "********...";
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, credentials: decrypted }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Get credentials error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
