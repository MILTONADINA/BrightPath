// INV-SEC-044: caller-supplied credential parsing for test-sms-connection.
//
// A supplied credential set is exactly one complete provider set, never a
// half that the handler completes from the platform's own keys:
//   - Africa's Talking: `api_key` (+ optional `username`)
//   - Twilio: `account_sid` AND `auth_token` together
// A `username` without an `api_key`, a lone `account_sid` or `auth_token`, a
// set that mixes both providers, an `account_sid` that is not a Twilio SID
// (`AC` + 32 hex digits), or any non-string value is invalid (400). A field
// that is PRESENT with value `null` is a non-string and is invalid too; only
// an absent (`undefined`) field is not supplied. Blank strings count as not
// supplied.

export interface SubmittedSmsCredentials {
  api_key?: string;
  username?: string;
  account_sid?: string;
  auth_token?: string;
}

export type SmsCredentialSelection =
  | { kind: "invalid" }
  | { kind: "none" }
  | { kind: "submitted"; credentials: SubmittedSmsCredentials };

const TWILIO_ACCOUNT_SID = /^AC[0-9a-f]{32}$/;

const FIELDS = ["api_key", "username", "account_sid", "auth_token"] as const;

export function selectSmsCredentials(
  bodyValue: unknown,
): SmsCredentialSelection {
  const body: Record<string, unknown> =
    bodyValue !== null && typeof bodyValue === "object" &&
      !Array.isArray(bodyValue)
      ? bodyValue as Record<string, unknown>
      : {};
  const credentials: SubmittedSmsCredentials = {};
  for (const field of FIELDS) {
    const value = body[field];
    if (value === undefined) continue;
    if (typeof value !== "string") return { kind: "invalid" };
    const trimmed = value.trim();
    if (trimmed !== "") credentials[field] = trimmed;
  }
  const { api_key, username, account_sid, auth_token } = credentials;
  if (username !== undefined && api_key === undefined) {
    return { kind: "invalid" };
  }
  if ((account_sid === undefined) !== (auth_token === undefined)) {
    return { kind: "invalid" };
  }
  if (account_sid !== undefined && !TWILIO_ACCOUNT_SID.test(account_sid)) {
    return { kind: "invalid" };
  }
  // Exactly one provider set: both together would probe two providers with
  // one request and spend a half-trusted pairing.
  if (api_key !== undefined && account_sid !== undefined) {
    return { kind: "invalid" };
  }
  if (
    api_key === undefined && account_sid === undefined
  ) return { kind: "none" };
  return { kind: "submitted", credentials };
}
