import {
  createSupabaseIdentifierLockStore,
  IdentifierRateLimitError,
  type RateLimitReservation,
  reserveRateLimitedAction,
} from "../_shared/identifier-rate-limit.ts";

export const PASSKEY_IDENTIFIER_LIMIT = 10;
export const PASSKEY_IP_LIMIT = 50;
export const PASSKEY_RATE_WINDOW_MS = 5 * 60 * 1000;

const CEREMONY_METHOD = "WEBAUTHN";
const CEREMONY_PATH = "/functions/v1/webauthn-authenticate";
const CEREMONY_KIND = "webauthn_authentication_v1";

export interface AuthenticationChallengeRecord {
  kind: typeof CEREMONY_KIND;
  ceremony_id: string;
  user_id: string | null;
  challenge: string;
  identifier_hash: string;
  ip_hash: string;
  expires_at: string;
}

export type AuthenticationCeremonyReservation = RateLimitReservation<string>;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function authenticationCeremonyKey(ceremonyId: string): string {
  return `webauthn-authentication:${ceremonyId}`;
}

export function normalizedPasskeyIdentifier(input: {
  email?: unknown;
  userId?: unknown;
}): string | null {
  if (typeof input.email === "string" && input.email.trim()) {
    return `email:${input.email.trim().toLowerCase()}`;
  }
  if (typeof input.userId === "string" && input.userId.trim()) {
    return `user:${input.userId.trim().toLowerCase()}`;
  }
  return null;
}

async function exactCount(
  result: PromiseLike<{ count: number | null; error: unknown }>,
  dimension: string,
): Promise<number> {
  const { count, error } = await result;
  if (error || !Number.isInteger(count) || (count ?? -1) < 0) {
    throw new IdentifierRateLimitError(
      `Passkey ${dimension} rate-limit count unavailable`,
    );
  }
  return count!;
}

function parseCeremony(value: unknown): AuthenticationChallengeRecord | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    row.kind !== CEREMONY_KIND ||
    typeof row.ceremony_id !== "string" ||
    !(typeof row.user_id === "string" || row.user_id === null) ||
    typeof row.challenge !== "string" ||
    typeof row.identifier_hash !== "string" ||
    typeof row.ip_hash !== "string" ||
    typeof row.expires_at !== "string"
  ) return null;
  return row as unknown as AuthenticationChallengeRecord;
}

/** Load one exact opaque ceremony from the already-applied idempotency store. */
export async function loadAuthenticationCeremony(
  // deno-lint-ignore no-explicit-any
  db: any,
  ceremonyId: string,
): Promise<{ data: AuthenticationChallengeRecord | null; error: unknown }> {
  const result = await db
    .from("idempotency_keys")
    .select("response")
    .eq("key", authenticationCeremonyKey(ceremonyId))
    .eq("method", CEREMONY_METHOD)
    .eq("path", CEREMONY_PATH)
    .maybeSingle();
  if (result.error) return { data: null, error: result.error };
  return { data: parseCeremony(result.data?.response), error: null };
}

/** Delete only the exact verified ceremony; one concurrent assertion wins. */
export async function consumeAuthenticationCeremony(
  // deno-lint-ignore no-explicit-any
  db: any,
  ceremony: AuthenticationChallengeRecord,
): Promise<{
  data: Array<{ key?: string; user_id?: string }> | null;
  error: { message?: string } | null;
}> {
  return await db
    .from("idempotency_keys")
    .delete()
    .eq("key", authenticationCeremonyKey(ceremony.ceremony_id))
    .eq("method", CEREMONY_METHOD)
    .eq("path", CEREMONY_PATH)
    .contains("response", {
      ceremony_id: ceremony.ceremony_id,
      user_id: ceremony.user_id,
      challenge: ceremony.challenge,
    })
    .select("key");
}

/**
 * Reserve both abuse budgets before inserting one opaque challenge. The
 * applied `idempotency_keys` table supplies unique ceremony identity and keeps
 * pre-login security state service-role-only; no pending schema is required.
 */
export async function reserveAuthenticationCeremony(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  identifier: string;
  clientIp: string;
  userId: string | null;
  ceremonyId: string;
  challenge: string;
  expiresAt: string;
  nowMs?: number;
  reserveAction?: typeof reserveRateLimitedAction;
}): Promise<AuthenticationCeremonyReservation> {
  const nowMs = options.nowMs ?? Date.now();
  const reserveAction = options.reserveAction ?? reserveRateLimitedAction;
  const identifierHash = await sha256Hex(options.identifier);
  const ipHash = await sha256Hex(options.clientIp);
  const windowStart = new Date(nowMs - PASSKEY_RATE_WINDOW_MS).toISOString();
  const store = createSupabaseIdentifierLockStore(options.db);

  const countDimension = (
    field: "identifier_hash" | "ip_hash",
    value: string,
  ) =>
    options.db
      .from("idempotency_keys")
      .select("*", { count: "exact", head: true })
      .eq("method", CEREMONY_METHOD)
      .eq("path", CEREMONY_PATH)
      .contains("response", { kind: CEREMONY_KIND, [field]: value })
      .gte("created_at", windowStart);

  const identifierSlot = await reserveAction({
    store,
    namespace: "passkey-auth-identifier",
    identifier: identifierHash,
    limit: PASSKEY_IDENTIFIER_LIMIT,
    windowMs: PASSKEY_RATE_WINDOW_MS,
    nowMs,
    count: () =>
      exactCount(
        countDimension("identifier_hash", identifierHash),
        "identifier",
      ),
    reserve: () =>
      reserveAction({
        store,
        namespace: "passkey-auth-ip",
        identifier: ipHash,
        limit: PASSKEY_IP_LIMIT,
        windowMs: PASSKEY_RATE_WINDOW_MS,
        nowMs,
        count: () => exactCount(countDimension("ip_hash", ipHash), "IP"),
        reserve: async () => {
          const row: AuthenticationChallengeRecord = {
            kind: CEREMONY_KIND,
            ceremony_id: options.ceremonyId,
            user_id: options.userId,
            challenge: options.challenge,
            identifier_hash: identifierHash,
            ip_hash: ipHash,
            expires_at: options.expiresAt,
          };
          const key = authenticationCeremonyKey(options.ceremonyId);
          const { data, error } = await options.db
            .from("idempotency_keys")
            .insert({
              key,
              method: CEREMONY_METHOD,
              path: CEREMONY_PATH,
              response: row,
              status_code: 102,
              expires_at: options.expiresAt,
            })
            .select("key")
            .maybeSingle();
          if (error || data?.key !== key) {
            throw new Error(
              (error as { message?: string } | null)?.message ??
                "WebAuthn authentication challenge was not persisted",
            );
          }
          return options.ceremonyId;
        },
      }),
  });

  if (!identifierSlot.allowed) return identifierSlot;
  return identifierSlot.value;
}
