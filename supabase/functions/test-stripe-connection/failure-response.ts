import { AUTHORIZATION_UNAVAILABLE_BODY } from "../_shared/platform-role-outage.ts";
import { PlatformRoleLookupUnavailableError } from "../_shared/test-connection-auth.ts";

export function stripeConnectionFailureResponse(error: unknown): {
  status: 200 | 503;
  body: Record<string, unknown>;
} {
  if (error instanceof PlatformRoleLookupUnavailableError) {
    return {
      status: 503,
      body: { ...AUTHORIZATION_UNAVAILABLE_BODY },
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
