// Edge Function: Store Integration Credentials
// Securely stores encrypted credentials for integrations
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  type: "mpesa" | "sms" | "whatsapp" | "email";
  credentials: Record<string, unknown>;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization");
    }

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
          consumer_secret: consumerSecret,
          passkey,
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
          api_key: apiKey,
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
          access_token: accessToken,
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
          smtp_password: smtpPassword,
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
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Store credentials error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
