// Edge Function: Test Stripe Connection
import { serve } from "../_shared/release-contained-serve.ts";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

import { corsHeaders } from "../_shared/cors.ts";
import {
  authRefusalResponse,
  connectionTestJson,
  connectionTestRefusal,
} from "../_shared/connection-test-responses.ts";
import {
  type ConnectionTestRateLimiter,
  connectionTestRateLimitResponse,
} from "../_shared/connection-test-rate-limit.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import { platformRoleOutageResponse } from "../_shared/platform-role-outage.ts";
import { STRIPE_PROVIDER_FAILURE_BODY } from "./failure-response.ts";

export async function handleTestStripeConnection(
  req: Request,
  rateLimit: ConnectionTestRateLimiter = connectionTestRateLimitResponse,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // AuthN: verify a real user (reject the anon key / a header-only check).
    const auth = await verifyUser(req);
    if ("error" in auth) {
      return authRefusalResponse(req, auth);
    }

    // INV-SEC-041: durable per-caller rate limit before any provider probe.
    const limited = await rateLimit(
      req,
      "test-stripe-connection",
      auth.userId,
    );
    if (limited) return limited;

    // AuthZ: this function discloses the platform Stripe account identity, so
    // only a platform_admin may call it.
    if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      return connectionTestRefusal(req, "forbidden");
    }

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");

    if (!stripeSecretKey) {
      return connectionTestJson(req, 200, {
        success: false,
        configured: false,
        message: "Stripe credentials not configured",
      });
    }

    // Test by fetching account info. Only a failure of the Stripe request
    // itself is a connection-test result (200); everything before it is
    // authentication/authorization and falls through to the catch below.
    let account;
    try {
      const stripe = new Stripe(stripeSecretKey, {
        apiVersion: "2023-10-16",
        httpClient: Stripe.createFetchHttpClient(),
      });
      account = await stripe.accounts.retrieve();
    } catch (error) {
      console.error("Stripe test error:", error);
      return connectionTestJson(req, 200, { ...STRIPE_PROVIDER_FAILURE_BODY });
    }

    return connectionTestJson(req, 200, {
      success: true,
      configured: true,
      message: "Stripe connection successful",
      account_name: account.business_profile?.name || account.email,
      country: account.country,
    });
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("Stripe test error:", error);
    return connectionTestJson(req, 500, {
      success: false,
      error: "Connection test failed",
    });
  }
}

if (import.meta.main) serve((req) => handleTestStripeConnection(req));
