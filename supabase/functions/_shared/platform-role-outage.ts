import { corsHeaders } from "./cors.ts";
import { PlatformRoleLookupUnavailableError } from "./test-connection-auth.ts";

/**
 * A platform-role lookup outage is a service failure, never a verdict: answer
 * 503 (the status verifyUser and the rate limiter use for the same outage) so
 * clients retry uniformly. Returns null for every other error so the caller's
 * own failure path still runs.
 */
export const AUTHORIZATION_UNAVAILABLE_BODY = {
  error: "Authorization check unavailable; please retry",
} as const;

export function authorizationUnavailableResponse(req: Request): Response {
  return new Response(
    JSON.stringify(AUTHORIZATION_UNAVAILABLE_BODY),
    {
      status: 503,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
}

export function platformRoleOutageResponse(
  error: unknown,
  req: Request,
): Response | null {
  if (!(error instanceof PlatformRoleLookupUnavailableError)) return null;
  return authorizationUnavailableResponse(req);
}
