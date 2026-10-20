// Edge Function: Test Stripe Connection
import { serve } from "../_shared/release-contained-serve.ts";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

import { corsHeaders } from "../_shared/cors.ts";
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
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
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
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");

    if (!stripeSecretKey) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "Stripe credentials not configured",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Test by fetching account info
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const account = await stripe.accounts.retrieve();

    return new Response(
      JSON.stringify({
        success: true,
        configured: true,
        message: "Stripe connection successful",
        account_name: account.business_profile?.name || account.email,
        country: account.country,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Stripe test error:", error);
    const failure = stripeConnectionFailureResponse(error);
    return new Response(
      JSON.stringify(failure.body),
      {
        status: failure.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
}

if (import.meta.main) serve((req) => handleTestStripeConnection(req));
