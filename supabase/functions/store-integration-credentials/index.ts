// Edge Function: Store Integration Credentials
// Securely stores encrypted credentials for integrations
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

// ---------------------------------------------------------------------------
// AES-256-GCM encryption helpers
// ---------------------------------------------------------------------------

function getEncryptionKey(): string {
  const key = Deno.env.get("ENCRYPTION_KEY");
  if (!key || key.length < 32) {
    throw new Error("ENCRYPTION_KEY must be set and at least 32 characters");
  }
  return key;
}

async function encrypt(plaintext: string, key: string): Promise<string> {
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key).slice(0, 32),
    "AES-GCM",
    false,
    ["encrypt"]
  );
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    keyMaterial,
    encoder.encode(plaintext)
  );
  // Return as iv:ciphertext in base64
  const combined = new Uint8Array([...iv, ...new Uint8Array(ciphertext)]);
  return btoa(String.fromCharCode(...combined));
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

// Fields that must be encrypted per integration type
const SENSITIVE_FIELDS: Record<string, string[]> = {
  mpesa: ["consumer_secret", "passkey"],
  sms: ["api_key"],
  whatsapp: ["access_token"],
  email: ["smtp_password"],
};

interface RequestBody {
  type: "mpesa" | "sms" | "whatsapp" | "email";
  credentials: Record<string, unknown>;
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

    // Create Supabase client with service role for database access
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

    // SECURITY: only org admins/owners may WRITE integration secrets. Was: any
    // authenticated tenant member could overwrite payment-gateway credentials.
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
        `Forbidden integration-credentials write: user=${user.id} tenant=${profile.tenant_id}`,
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
    const { type, credentials } = body;

    let result;

    switch (type) {
      case "mpesa": {
        const { shortcode, consumerKey, consumerSecret, passkey, isSandbox } =
          credentials as {
            shortcode: string;
            consumerKey: string;
            consumerSecret: string;
            passkey: string;
            isSandbox: boolean;
          };

        result = await supabase.from("mpesa_settings").upsert({
          tenant_id: profile.tenant_id,
          shortcode,
          consumer_key: consumerKey,
          consumer_secret: await encrypt(consumerSecret, encryptionKey),
          passkey: await encrypt(passkey, encryptionKey),
          is_sandbox: isSandbox,
          is_enabled: true,
        });
        break;
      }

      case "sms": {
        const { provider, apiKey, senderId } = credentials as {
          provider: string;
          apiKey: string;
          senderId: string;
        };

        result = await supabase.from("sms_settings").upsert({
          tenant_id: profile.tenant_id,
          provider,
          api_key: await encrypt(apiKey, encryptionKey),
          sender_id: senderId,
          is_enabled: true,
        });
        break;
      }

      case "whatsapp": {
        const { businessId, accessToken, phoneNumberId } = credentials as {
          businessId: string;
          accessToken: string;
          phoneNumberId: string;
        };

        result = await supabase.from("whatsapp_settings").upsert({
          tenant_id: profile.tenant_id,
          business_id: businessId,
          access_token: await encrypt(accessToken, encryptionKey),
          phone_number_id: phoneNumberId,
          is_enabled: true,
        });
        break;
      }

      case "email": {
        const {
          smtpHost,
          smtpPort,
          smtpUsername,
          smtpPassword,
          fromEmail,
          fromName,
          useTls,
        } = credentials as {
          smtpHost: string;
          smtpPort: number;
          smtpUsername: string;
          smtpPassword: string;
          fromEmail: string;
          fromName: string;
          useTls?: boolean;
        };

        result = await supabase.from("email_settings").upsert({
          tenant_id: profile.tenant_id,
          smtp_host: smtpHost,
          smtp_port: smtpPort,
          smtp_username: smtpUsername,
          smtp_password: await encrypt(smtpPassword, encryptionKey),
          from_email: fromEmail,
          from_name: fromName,
          use_tls: useTls ?? true,
          is_enabled: true,
        });
        break;
      }

      default:
        throw new Error(`Unknown integration type: ${type}`);
    }

    if (result.error) {
      throw result.error;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `${type} credentials stored successfully`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Store credentials error:", error);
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
