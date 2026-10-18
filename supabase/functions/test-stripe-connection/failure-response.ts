import { PlatformRoleLookupUnavailableError } from "../_shared/test-connection-auth.ts";

export function stripeConnectionFailureResponse(error: unknown): {
  status: 200 | 503;
  body: Record<string, unknown>;
} {
  if (error instanceof PlatformRoleLookupUnavailableError) {
    return {
      status: 503,
      body: { error: "Authorization check unavailable; please retry" },
    };
  }
  return {
    status: 200,
    body: {
      success: false,
      configured: true,
      message: "Stripe connection failed",
      error: "Connection test failed",
    },
  };
}
