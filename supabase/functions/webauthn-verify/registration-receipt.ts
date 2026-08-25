const RECEIPT_METHOD = "POST";
const RECEIPT_PATH = "/functions/v1/webauthn-verify";
const RECEIPT_PENDING = 102;
const RECEIPT_COMPLETE = 200;

type DbError = { code?: string; message?: string } | null;

export interface RegistrationReceiptPayload {
  kind: "webauthn_registration_v1";
  user_id: string;
  tenant_id: string;
  credential_id: string;
  challenge: string;
  public_key: string;
  counter: number;
  name: string;
}

interface ReceiptRow {
  key: string;
  response: unknown;
  status_code: number | null;
  expires_at: string;
}

export interface RegistrationReceipt {
  key: string;
  payload: RegistrationReceiptPayload;
  completed: boolean;
  created: boolean;
}

export class RegistrationReceiptError extends Error {
  constructor(
    readonly code: "unavailable" | "conflict" | "expired",
    message: string,
  ) {
    super(message);
    this.name = "RegistrationReceiptError";
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function registrationReceiptKey(
  userId: string,
  challenge: string,
): Promise<string> {
  return `webauthn-registration:${await sha256Hex(`${userId}\0${challenge}`)}`;
}

function samePayload(
  actual: unknown,
  expected: RegistrationReceiptPayload,
): boolean {
  if (!actual || typeof actual !== "object") return false;
  const row = actual as Record<string, unknown>;
  return Object.entries(expected).every(([key, value]) => row[key] === value);
}

// deno-lint-ignore no-explicit-any
async function readReceipt(db: any, key: string): Promise<ReceiptRow | null> {
  const { data, error } = await db
    .from("idempotency_keys")
    .select("key, response, status_code, expires_at")
    .eq("key", key)
    .eq("method", RECEIPT_METHOD)
    .eq("path", RECEIPT_PATH)
    .maybeSingle();
  if (error) {
    throw new RegistrationReceiptError(
      "unavailable",
      (error as DbError)?.message ?? "Registration receipt lookup failed",
    );
  }
  return data as ReceiptRow | null;
}

export async function findRegistrationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  payload: RegistrationReceiptPayload;
  nowMs?: number;
}): Promise<RegistrationReceipt | null> {
  const nowMs = options.nowMs ?? Date.now();
  const key = await registrationReceiptKey(
    options.payload.user_id,
    options.payload.challenge,
  );
  const existing = await readReceipt(options.db, key);
  return existing ? classifyReceipt(existing, options.payload, nowMs) : null;
}

function classifyReceipt(
  row: ReceiptRow,
  payload: RegistrationReceiptPayload,
  nowMs: number,
): RegistrationReceipt {
  if (!samePayload(row.response, payload)) {
    throw new RegistrationReceiptError(
      "conflict",
      "Registration receipt does not match this credential",
    );
  }
  if (Date.parse(row.expires_at) <= nowMs) {
    throw new RegistrationReceiptError(
      "expired",
      "Registration recovery window has expired",
    );
  }
  if (![RECEIPT_PENDING, RECEIPT_COMPLETE].includes(row.status_code ?? -1)) {
    throw new RegistrationReceiptError(
      "conflict",
      "Registration receipt has an invalid state",
    );
  }
  return {
    key: row.key,
    payload,
    completed: row.status_code === RECEIPT_COMPLETE,
    created: false,
  };
}

/**
 * Reserve a replay receipt before consuming the registration challenge. The
 * applied idempotency_keys table is the durable single-winner; an exact retry
 * reuses its immutable payload while any changed credential is rejected.
 */
export async function reserveRegistrationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  payload: RegistrationReceiptPayload;
  nowMs?: number;
}): Promise<RegistrationReceipt> {
  const nowMs = options.nowMs ?? Date.now();
  const existing = await findRegistrationReceipt(options);
  if (existing) return existing;
  const key = await registrationReceiptKey(
    options.payload.user_id,
    options.payload.challenge,
  );

  const expiresAt = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await options.db
    .from("idempotency_keys")
    .insert({
      key,
      method: RECEIPT_METHOD,
      path: RECEIPT_PATH,
      response: options.payload,
      status_code: RECEIPT_PENDING,
      tenant_id: options.payload.tenant_id,
      expires_at: expiresAt,
    })
    .select("key")
    .maybeSingle();
  if (!error && data?.key === key) {
    return {
      key,
      payload: options.payload,
      completed: false,
      created: true,
    };
  }
  if ((error as DbError)?.code === "23505") {
    const winner = await readReceipt(options.db, key);
    if (winner) return classifyReceipt(winner, options.payload, nowMs);
  }
  throw new RegistrationReceiptError(
    "unavailable",
    (error as DbError)?.message ?? "Registration receipt reservation failed",
  );
}

/** Mark an exact pending receipt complete before acknowledging registration. */
export async function completeRegistrationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  receipt: RegistrationReceipt;
}): Promise<void> {
  if (options.receipt.completed) return;
  const { data, error } = await options.db
    .from("idempotency_keys")
    .update({
      response: options.receipt.payload,
      status_code: RECEIPT_COMPLETE,
    })
    .eq("key", options.receipt.key)
    .eq("method", RECEIPT_METHOD)
    .eq("path", RECEIPT_PATH)
    .eq("status_code", RECEIPT_PENDING)
    .select("key");
  if (error || data?.length !== 1) {
    const winner = await readReceipt(options.db, options.receipt.key);
    if (
      winner?.status_code === RECEIPT_COMPLETE &&
      samePayload(winner.response, options.receipt.payload)
    ) return;
    throw new RegistrationReceiptError(
      "unavailable",
      (error as DbError)?.message ?? "Registration receipt completion failed",
    );
  }
}

export function isExactRegisteredCredential(
  row: unknown,
  payload: RegistrationReceiptPayload,
): boolean {
  if (!row || typeof row !== "object") return false;
  const credential = row as Record<string, unknown>;
  return credential.user_id === payload.user_id &&
    credential.tenant_id === payload.tenant_id &&
    credential.credential_id === payload.credential_id &&
    credential.public_key === payload.public_key;
}

export async function registeredCredentialDisposition(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  payload: RegistrationReceiptPayload;
}): Promise<"absent" | "exact" | "conflict"> {
  const { data, error } = await options.db
    .from("webauthn_credentials")
    .select("user_id, tenant_id, credential_id, public_key")
    .eq("credential_id", options.payload.credential_id)
    .maybeSingle();
  if (error) {
    throw new RegistrationReceiptError(
      "unavailable",
      (error as DbError)?.message ?? "Credential reconciliation failed",
    );
  }
  if (!data) return "absent";
  return isExactRegisteredCredential(data, options.payload)
    ? "exact"
    : "conflict";
}
