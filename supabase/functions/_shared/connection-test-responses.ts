// INV-SEC-042: the single response grammar of the provider connection-test
// edge functions (stripe, mpesa, sms, email, whatsapp).
//
// Every non-preflight response a handler or shared guard returns is built by
// `connectionTestJson`, so status, JSON body, Content-Type and CORS headers
// have exactly one construction site. Every refusal a caller can receive from
// verifyUser or a handler authorization gate is a member of the closed
// `CONNECTION_TEST_REFUSALS` table; a refusal that is not in the table cannot
// be expressed. The specs pin each table entry literally and assert that no
// handler constructs a `Response` of its own.
import { corsHeaders } from "./cors.ts";

export interface ConnectionTestRefusal {
  readonly status: 401 | 403 | 503;
  readonly error: string;
}

export const CONNECTION_TEST_REFUSALS = {
  missingAuthorization: { status: 401, error: "Missing authorization header" },
  invalidToken: { status: 401, error: "Invalid or expired token" },
  authenticationUnavailable: {
    status: 503,
    error: "Authentication service unavailable",
  },
  accountInactive: { status: 401, error: "Account is not active" },
  organisationInactive: { status: 401, error: "Organisation is not active" },
  accountStatusUnavailable: {
    status: 503,
    error: "Unable to verify account status",
  },
  tenantStatusUnavailable: {
    status: 503,
    error: "Unable to verify tenant status",
  },
  noTenant: { status: 403, error: "No tenant for user" },
  forbidden: { status: 403, error: "Forbidden" },
  authorizationUnavailable: {
    status: 503,
    error: "Authorization check unavailable; please retry",
  },
} as const satisfies Record<string, ConnectionTestRefusal>;

export type ConnectionTestRefusalKey = keyof typeof CONNECTION_TEST_REFUSALS;

/** The one place a connection-test JSON response is constructed. */
export function connectionTestJson(
  req: Request,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });
}

/** Answer a caller with a member of the closed refusal table. */
export function connectionTestRefusal(
  req: Request,
  key: ConnectionTestRefusalKey,
): Response {
  const refusal = CONNECTION_TEST_REFUSALS[key];
  return connectionTestJson(req, refusal.status, { error: refusal.error });
}

/**
 * Pass a verifyUser refusal through unchanged. The parameter type is only
 * `{ error, status }`, so the compiler does not restrict it to the table: that
 * is enforced by the INV-SEC-042 specs, which pin every verifyUser branch and
 * assert verifyUser holds no refusal text or status of its own.
 */
export function authRefusalResponse(
  req: Request,
  auth: { error: string; status: number },
): Response {
  return connectionTestJson(req, auth.status, { error: auth.error });
}
