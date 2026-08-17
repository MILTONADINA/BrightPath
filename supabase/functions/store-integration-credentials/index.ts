// Edge Function: Store Integration Credentials
// Securely stores encrypted credentials for integrations
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeCredentialCaller } from "./caller-auth.ts";
import { assertWhatsAppPhoneNumberClaim } from "./whatsapp-claim.ts";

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

interface RequestBody {
  // Accept both the legacy `type` field and the caller's `integration_type`
  // (edgeFunctionService.storeIntegrationCredentials sends `integration_type`).
  type?: "mpesa" | "sms" | "whatsapp" | "email";
  integration_type?: "mpesa" | "sms" | "whatsapp" | "email";
  credentials: Record<string, unknown>;
  enabled?: boolean;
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

    // SECURITY: only org admins/owners may WRITE integration secrets (was: any
    // authenticated tenant member could overwrite payment-gateway credentials),
    // and the account + device session must still be live. F1236: a locked or
    // signed-out-everywhere admin keeps its role rows and its unexpired JWT, so
    // the role check alone let a blocked session rewrite payment/messaging
    // credentials here. authorizeCredentialCaller enforces profiles.status and
    // the user_sessions revocation state the way NestJS's SupabaseStrategy does
    // (which never runs for a direct edge invocation), and reports lookup
    // outages as 503 instead of mislabelling them as a permission decision.
    const caller = await authorizeCredentialCaller(supabase, authHeader);
    if (!caller.ok) {
      console.warn(
        `Rejected integration-credentials write: status=${caller.status} reason=${caller.error}`,
      );
      return new Response(
        JSON.stringify({ success: false, error: caller.error }),
        {
          status: caller.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const profile = { tenant_id: caller.tenantId };

    const body: RequestBody = await req.json();
    const type = body.type ?? body.integration_type;
    const { credentials, enabled } = body;
    const isActive = enabled ?? true;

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

        result = await supabase.from("mpesa_settings").upsert(
          {
            tenant_id: profile.tenant_id,
            shortcode,
            consumer_key: consumerKey,
            consumer_secret: await encrypt(consumerSecret, encryptionKey),
            passkey: await encrypt(passkey, encryptionKey),
            environment: isSandbox ? "sandbox" : "production",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_id" },
        );
        break;
      }

      case "sms": {
        const { provider, apiKey, senderId } = credentials as {
          provider: string;
          apiKey: string;
          senderId: string;
        };

        result = await supabase.from("sms_settings").upsert(
          {
            tenant_id: profile.tenant_id,
            provider,
            api_key_encrypted: await encrypt(apiKey, encryptionKey),
            sender_id: senderId,
            is_active: isActive,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_id" },
        );
        break;
      }

      case "whatsapp": {
        const { businessId, accessToken, phoneNumberId } = credentials as {
          businessId: string;
          accessToken: string;
          phoneNumberId: string;
        };

        // SECURITY (F1235): phone_number_id is the authoritative inbound-routing
        // key whatsapp-webhook resolves tenants by, and the table is unique on
        // tenant_id only. Persisting an unverified client-supplied id let a
        // tenant-B admin hijack (or 503-trap) tenant A's inbound messages.
        // Fail closed BEFORE the write: the id must not be claimed by another
        // tenant, and the submitted token must own it at Meta.
        const claim = await assertWhatsAppPhoneNumberClaim(supabase, {
          tenantId: profile.tenant_id,
          phoneNumberId,
          accessToken,
        });
        if (!claim.ok) {
          console.warn(
            `Rejected WhatsApp number claim: tenant=${profile.tenant_id} status=${claim.status}`,
          );
          return new Response(
            JSON.stringify({ success: false, error: claim.error }),
            {
              status: claim.status,
              headers: {
                ...corsHeaders(req.headers.get("origin")),
                "Content-Type": "application/json",
              },
            },
          );
        }

        result = await supabase.from("whatsapp_settings").upsert(
          {
            tenant_id: profile.tenant_id,
            provider: "meta",
            business_account_id: businessId,
            api_key_encrypted: await encrypt(accessToken, encryptionKey),
            phone_number_id: phoneNumberId,
            is_active: isActive,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_id" },
        );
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

        result = await supabase.from("email_settings").upsert(
          {
            tenant_id: profile.tenant_id,
            smtp_host: smtpHost,
            smtp_port: smtpPort,
            smtp_username: smtpUsername,
            smtp_password: await encrypt(smtpPassword, encryptionKey),
            from_email: fromEmail,
            from_name: fromName,
            use_tls: useTls ?? true,
            is_active: isActive,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "tenant_id" },
        );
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
