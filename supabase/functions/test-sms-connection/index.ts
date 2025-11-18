import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { edgeConfig, createErrorResponse } from "../_shared/config.ts";
import { fetchWithTimeout } from "../_shared/fetch-with-timeout.ts";
import { validateOrigin, getCorsHeaders, handleCorsPreflightPayment } from "../_shared/cors.ts";

serve(async (req) => {
  // Handle OPTIONS preflight
  if (req.method === "OPTIONS") {
    return handleCorsPreflightPayment(req);
  }

  // Validate origin
  const originError = validateOrigin(req);
  if (originError) return originError;

  try {
    const { provider, api_key, username, sender_id, account_sid, auth_token, is_sandbox } = await req.json();

    if (provider === "africas_talking") {
      if (!api_key || !username) {
        return createErrorResponse("API key and username are required", "INVALID_REQUEST", {}, 400);
      }
      // Test Africa's Talking API connection
      // Use the balance check endpoint as a connection test
      const apiUrl = is_sandbox
        ? "https://api.sandbox.africastalking.com/version1/user"
        : "https://api.africastalking.com/version1/user";

      const response = await fetchWithTimeout(
        apiUrl,
        {
          method: "GET",
          headers: {
            "apiKey": api_key,
            "Accept": "application/json",
          },
        },
        edgeConfig.timeouts.default
      );

      if (!response.ok) {
        const errorText = await response.text();
        return createErrorResponse(
          `API connection failed: ${errorText || response.statusText}`,
          "CONNECTION_FAILED",
          {},
          400
        );
      }

      const result = await response.json();

      return new Response(
        JSON.stringify({
          success: true,
          message: "SMS connection test successful",
          provider: "africas_talking",
          sandbox: is_sandbox,
        }),
        {
          status: 200,
          headers: { ...getCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    } else if (provider === "twilio") {
      if (!account_sid || !auth_token || !sender_id) {
        return createErrorResponse("Account SID, Auth Token, and Phone Number are required", "INVALID_REQUEST", {}, 400);
      }

      // Test Twilio API connection by fetching account details
      const twilioUrl = `https://${account_sid}:${auth_token}@api.twilio.com/2010-04-01/Accounts/${account_sid}.json`;

      const response = await fetchWithTimeout(
        twilioUrl,
        {
          method: "GET",
          headers: {
            "Accept": "application/json",
          },
        },
        edgeConfig.timeouts.default
      );

      if (!response.ok) {
        const errorText = await response.text();
        return createErrorResponse(
          `Twilio API connection failed: ${errorText || response.statusText}`,
          "CONNECTION_FAILED",
          {},
          400
        );
      }

      const result = await response.json();

      return new Response(
        JSON.stringify({
          success: true,
          message: "Twilio connection test successful",
          provider: "twilio",
          accountName: result.friendly_name,
        }),
        {
          status: 200,
          headers: { ...getCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    } else {
      return createErrorResponse(`Unsupported provider: ${provider}`, "UNSUPPORTED_PROVIDER", {}, 400);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("SMS connection test error:", error);
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

