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
import { stripeConnectionFailureResponse } from "./failure-response.ts";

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

    // Test by fetching account info
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const account = await stripe.accounts.retrieve();

    return connectionTestJson(req, 200, {
      success: true,
      configured: true,
      message: "Stripe connection successful",
      account_name: account.business_profile?.name || account.email,
      country: account.country,
    });
  } catch (error) {
    console.error("Stripe test error:", error);
    const failure = stripeConnectionFailureResponse(error);
    return connectionTestJson(req, failure.status, failure.body);
  }
}

if (import.meta.main) serve((req) => handleTestStripeConnection(req));
