/**
 * Feature 42 FR-001 / FR-002 / FR-010 / FR-014 / US-42.1: the portal side of
 * the NestJS ceremonies (backend/src/auth/web-ceremonies):
 *
 *   POST /api/v1/auth/web-session/recovery/start     (anonymous, identity-opaque)
 *   POST /api/v1/auth/web-session/recovery/complete  (anonymous, emailed link)
 *   POST /api/v1/auth/web-session/setup/complete     (anonymous, invitation link)
 *   POST /api/v1/auth/web-session/mfa/enroll|verify|replace  (cookie + CSRF)
 *
 * Step-up (`/elevate`) lives in bff-elevation.ts and is reused as is.
 *
 * Every call goes through bffRequest: same-origin, cookie only, no bearer
 * header, no cache, no redirects. Nothing here imports provider
 * Auth or stores a token; responses are reduced to allowlisted projections and
 * clients discriminate by error `code` first, HTTP status only as a fallback.
 */
import { getCsrfProof } from "./csrf-proof";
import { bffRequest, newIntentId, type BffHttpResult, type FetchLike } from "./bff-session-http";
import { BFF_COPY } from "./bff-session-types";

export type CeremonyFailure =
  | "link_invalid"
  | "password_policy"
  | "code_invalid"
  | "binding_mismatch"
  | "not_pending"
  | "factor_limit"
  | "elevation_required"
  | "reauth"
  | "throttled"
  | "disabled"
  | "degraded"
  | "offline"
  | "rejected";

export type CeremonyResult<T> = { ok: true; value: T } | { ok: false; failure: CeremonyFailure };

/** Screen Requirements / UX Content copy (feature 42). Generic and identity-opaque. */
export const CEREMONY_COPY = {
  identityOpaque: "If this address can sign in, we sent a link.",
  linkInvalid: "This link is invalid or has expired. Ask your administrator for a new invitation.",
  linkMissing: "This link is incomplete. Ask your administrator for a new invitation.",
  linkCompleted: "Your password is set. Sign in with your new password.",
  passwordPolicy:
    "Choose a password of at least 12 characters with upper and lower case letters, a number and a symbol.",
  passwordMismatch: "The two passwords do not match.",
  codeInvalid: "The code could not be verified.",
  codeShape: "Enter the 6-digit code from your authenticator app.",
  bindingMismatch: "This setup step belongs to another sign-in. Start again.",
  notPending: "This setup step is no longer pending. Start again.",
  factorLimit: "Two authenticators are already set up. Replace one instead.",
  elevationRequired: "Confirm your password and authenticator code to continue.",
  secondFactor: "Add a second authenticator on a different device so you cannot be locked out.",
  noFallback: "There is no text-message or email code for this portal.",
  operatorReset:
    "Lost access to your authenticators? Ask your school administrator for an operator-assisted reset.",
  stepUp:
    "For your security, confirm it is you to continue (valid for 15 minutes, for this action only).",
  replacedSignedOut: "Your authenticator was replaced and every session was signed out. Sign in again.",
  reauth: BFF_COPY.reauth,
  throttled: BFF_COPY.throttled,
  disabled: BFF_COPY.disabled,
  degraded: BFF_COPY.degraded,
  offline: BFF_COPY.offline,
  rejected: "This could not be completed. Reload the page and try again.",
} as const;

const FAILURE_COPY: Record<CeremonyFailure, string> = {
  link_invalid: CEREMONY_COPY.linkInvalid,
  password_policy: CEREMONY_COPY.passwordPolicy,
  code_invalid: CEREMONY_COPY.codeInvalid,
  binding_mismatch: CEREMONY_COPY.bindingMismatch,
  not_pending: CEREMONY_COPY.notPending,
  factor_limit: CEREMONY_COPY.factorLimit,
  elevation_required: CEREMONY_COPY.elevationRequired,
  reauth: CEREMONY_COPY.reauth,
  throttled: CEREMONY_COPY.throttled,
  disabled: CEREMONY_COPY.disabled,
  degraded: CEREMONY_COPY.degraded,
  offline: CEREMONY_COPY.offline,
  rejected: CEREMONY_COPY.rejected,
};

export function ceremonyFailureCopy(failure: CeremonyFailure): string {
  return FAILURE_COPY[failure];
}

/** Registered codes (backend ceremony-errors.helper.ts / error-codes.ts). */
const CODE_FAILURES: Record<string, CeremonyFailure> = {
  "AUTH.CEREMONY.LINK_INVALID": "link_invalid",
  "AUTH.CEREMONY.ATTEMPT_INVALID": "rejected",
  "AUTH.CEREMONY.UNAVAILABLE": "degraded",
  "AUTH.PASSWORD.POLICY_REJECTED": "password_policy",
  "AUTH.MFA.VERIFICATION_FAILED": "code_invalid",
  "AUTH.MFA.BUDGET_EXHAUSTED": "throttled",
  "AUTH.MFA.BINDING_MISMATCH": "binding_mismatch",
  "AUTH.MFA.FACTOR_NOT_PENDING": "not_pending",
  "AUTH.MFA.FACTOR_LIMIT": "factor_limit",
  "AUTH.ELEVATION.REQUIRED": "elevation_required",
  "RELEASE.OPERATION.DISABLED": "disabled",
  "RELEASE.AUTHORITY.UNAVAILABLE": "degraded",
  RELEASE_AUTHORITY_UNAVAILABLE: "degraded",
};

function errorCodeOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  if (typeof record.code === "string") return record.code;
  const nested = record.error as Record<string, unknown> | undefined;
  if (typeof nested === "object" && nested !== null && typeof nested.code === "string") return nested.code;
  return null;
}

/** Code first; HTTP status only when the body carries no registered code. */
export function classifyCeremonyFailure(result: BffHttpResult, principalBound: boolean): CeremonyFailure {
  const code = errorCodeOf(result.body);
  if (code && CODE_FAILURES[code]) return CODE_FAILURES[code];
  const { status } = result;
  if (status === 0) return "offline";
  if (status === 429) return "throttled";
  if (status === 404 || status === 501) return "disabled";
  if (status >= 502 && status <= 504) return "degraded";
  if (status === 401 && principalBound) return "reauth";
  if (status === 400 && !principalBound) return "link_invalid";
  return "rejected";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOTP = /^[0-9]{6}$/;

export function isValidRecoveryEmail(email: string): boolean {
  return email.length <= 320 && EMAIL.test(email);
}

/** UX mirror of the backend policy (backend stays authoritative). */
export function meetsCeremonyPasswordPolicy(password: string): boolean {
  return (
    password.length >= 12 &&
    password.length <= 1024 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

/**
 * Read the single-use link token from the URL fragment (`#token=...`). The
 * fragment never reaches a server log or Referer header; the caller removes
 * it from the address bar right after reading it.
 */
export function readLinkToken(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const token = params.get("token");
  return token !== null && LINK_TOKEN.test(token) ? token : null;
}

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

/** Identity-opaque: every 202 is the same success whatever the account state. */
export async function startRecovery(email: string, fetcher: FetchLike = defaultFetch): Promise<CeremonyResult<null>> {
  const trimmed = email.trim();
  if (!isValidRecoveryEmail(trimmed)) return { ok: false, failure: "rejected" };
  const result = await bffRequest(fetcher, { method: "POST", path: "/recovery/start", body: { email: trimmed } });
  if (result.status === 202 || result.status === 200) return { ok: true, value: null };
  const failure = classifyCeremonyFailure(result, false);
  // A 400 here is a malformed address, never a statement about an account.
  return { ok: false, failure: failure === "link_invalid" ? "rejected" : failure };
}

export type LinkCeremonyKind = "recovery" | "setup";

/**
 * Complete a recovery or setup link. A lost response (status 0) is retried
 * once with the SAME intent_id: the backend returns the first outcome for a
 * replayed completed intent, so this never completes the link twice.
 */
export async function completeLinkCeremony(
  kind: LinkCeremonyKind,
  token: string,
  newPassword: string,
  fetcher: FetchLike = defaultFetch,
  intentId: string = newIntentId(),
): Promise<CeremonyResult<null>> {
  if (!LINK_TOKEN.test(token)) return { ok: false, failure: "link_invalid" };
  if (!meetsCeremonyPasswordPolicy(newPassword)) return { ok: false, failure: "password_policy" };
  const request = {
    method: "POST" as const,
    path: kind === "recovery" ? "/recovery/complete" : "/setup/complete",
    body: { token, new_password: newPassword, intent_id: intentId },
  };
  let result = await bffRequest(fetcher, request);
  if (result.status === 0) result = await bffRequest(fetcher, request);
  if (result.status === 200) return { ok: true, value: null };
  return { ok: false, failure: classifyCeremonyFailure(result, false) };
}

export interface MfaEnrolment {
  factorRef: string;
  otpauthUri: string;
  /** Base32 secret for manual entry, parsed from the otpauth URI. */
  secret: string;
  expiresAt: string;
}

/** Allowlist projection of WebCeremonyMfaEnrolmentDto. */
export function parseMfaEnrolment(body: unknown): MfaEnrolment | null {
  if (typeof body !== "object" || body === null) return null;
  const { factor_ref, otpauth_uri, expires_at } = body as Record<string, unknown>;
  if (typeof factor_ref !== "string" || !UUID.test(factor_ref)) return null;
  if (typeof otpauth_uri !== "string" || otpauth_uri.length > 2048) return null;
  if (!otpauth_uri.startsWith("otpauth://totp/")) return null;
  if (typeof expires_at !== "string" || !Number.isFinite(Date.parse(expires_at))) return null;
  let secret: string | null = null;
  try {
    secret = new URL(otpauth_uri).searchParams.get("secret");
  } catch {
    secret = null;
  }
  if (!secret || !/^[A-Z2-7]+=*$/i.test(secret)) return null;
  return { factorRef: factor_ref, otpauthUri: otpauth_uri, secret: secret.toUpperCase(), expiresAt: expires_at };
}

async function principalCall<T>(
  path: string,
  body: Record<string, unknown>,
  parse: (raw: unknown) => T | null,
  fetcher: FetchLike,
): Promise<CeremonyResult<T>> {
  // Fail closed locally: a principal ceremony never runs without the proof.
  if (getCsrfProof() === null) return { ok: false, failure: "reauth" };
  const result = await bffRequest(fetcher, { method: "POST", path, body, csrf: true });
  if (result.status === 200) {
    const value = parse(result.body);
    return value === null ? { ok: false, failure: "rejected" } : { ok: true, value };
  }
  return { ok: false, failure: classifyCeremonyFailure(result, true) };
}

export function enrollMfaFactor(intentId: string, fetcher: FetchLike = defaultFetch) {
  if (!UUID.test(intentId)) return Promise.resolve<CeremonyResult<MfaEnrolment>>({ ok: false, failure: "rejected" });
  return principalCall("/mfa/enroll", { intent_id: intentId }, parseMfaEnrolment, fetcher);
}

export function replaceMfaFactor(factorRef: string, intentId: string, fetcher: FetchLike = defaultFetch) {
  if (!UUID.test(factorRef) || !UUID.test(intentId)) {
    return Promise.resolve<CeremonyResult<MfaEnrolment>>({ ok: false, failure: "rejected" });
  }
  return principalCall("/mfa/replace", { factor_ref: factorRef, intent_id: intentId }, parseMfaEnrolment, fetcher);
}

export interface MfaVerifyResult {
  status: "ACTIVATED" | "REPLACED";
  sessionsRevoked: boolean;
}

function parseVerify(body: unknown): MfaVerifyResult | null {
  if (typeof body !== "object" || body === null) return null;
  const { status, sessions_revoked } = body as Record<string, unknown>;
  if (status !== "ACTIVATED" && status !== "REPLACED") return null;
  if (typeof sessions_revoked !== "boolean") return null;
  return { status, sessionsRevoked: sessions_revoked };
}

/** Never retried: a TOTP time step is single use on the server. */
export function verifyMfaFactor(factorRef: string, code: string, fetcher: FetchLike = defaultFetch) {
  if (!UUID.test(factorRef)) return Promise.resolve<CeremonyResult<MfaVerifyResult>>({ ok: false, failure: "rejected" });
  if (!TOTP.test(code)) return Promise.resolve<CeremonyResult<MfaVerifyResult>>({ ok: false, failure: "code_invalid" });
  return principalCall("/mfa/verify", { factor_ref: factorRef, code }, parseVerify, fetcher);
}

/** Keep only digits from typed or pasted input, at most six. */
export function normalizeTotpInput(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}
