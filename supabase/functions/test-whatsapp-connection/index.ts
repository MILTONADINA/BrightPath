import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
    const { phone_number_id, access_token, is_sandbox } = await req.json();

    if (!phone_number_id || !access_token) {
      return createErrorResponse("Phone Number ID and Access Token are required", "INVALID_REQUEST", {}, 400);
    }

    // Test WhatsApp Business API connection
    // Use the phone number info endpoint as a connection test
    const apiUrl = is_sandbox
      ? `https://graph.facebook.com/v18.0/${phone_number_id}`
      : `https://graph.facebook.com/v18.0/${phone_number_id}`;

    const response = await fetchWithTimeout(
      `${apiUrl}?fields=verified_name,display_phone_number`,
      {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${access_token}`,
          "Accept": "application/json",
        },
      },
      edgeConfig.timeouts.default
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: { message: response.statusText } }));
      return createErrorResponse(
        `API connection failed: ${errorData.error?.message || response.statusText}`,
        "CONNECTION_FAILED",
        {},
        400
      );
    }

    const result = await response.json();

    return new Response(
      JSON.stringify({
        success: true,
        message: "WhatsApp connection test successful",
        phone_number: result.display_phone_number,
        verified_name: result.verified_name,
        sandbox: is_sandbox,
      }),
      {
        status: 200,
        headers: { ...getCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("WhatsApp connection test error:", error);
    return createErrorResponse(errorMessage, "INTERNAL_ERROR", {}, 500);
  }
});

