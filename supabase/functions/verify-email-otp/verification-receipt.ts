const RECEIPT_METHOD = "POST";
const RECEIPT_PATH = "/functions/v1/verify-email-otp";
const RECEIPT_PENDING = 102;
const RECEIPT_COMPLETE = 200;
const RECEIPT_TTL_MS = 20 * 60 * 1000;

type DbError = { code?: string; message?: string } | null;

export interface OtpVerificationReceiptPayload {
  kind: "email_otp_verification_v1";
  operation_id: string;
  verification_id: string;
  email: string;
  otp_hash: string;
}

interface ReceiptRow {
  key: string;
  response: unknown;
  status_code: number | null;
  expires_at: string;
}

export interface OtpVerificationReceipt {
  key: string;
  payload: OtpVerificationReceiptPayload;
  completed: boolean;
  created: boolean;
}

export interface ReceiptOtpRow {
  id: string;
  used: boolean;
  expires_at: string;
}

export class OtpVerificationReceiptError extends Error {
  constructor(
    readonly code: "unavailable" | "conflict" | "expired",
    message: string,
  ) {
    super(message);
    this.name = "OtpVerificationReceiptError";
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function otpVerificationReceiptKey(
  verificationId: string,
): Promise<string> {
  return `email-otp-verification:${await sha256Hex(verificationId)}`;
}

function samePayload(
  actual: unknown,
  expected: OtpVerificationReceiptPayload,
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
    throw new OtpVerificationReceiptError(
      "unavailable",
      (error as DbError)?.message ?? "OTP verification receipt lookup failed",
    );
  }
  return data as ReceiptRow | null;
}

function classifyReceipt(
  row: ReceiptRow,
  payload: OtpVerificationReceiptPayload,
  nowMs: number,
): OtpVerificationReceipt {
  if (!samePayload(row.response, payload)) {
    throw new OtpVerificationReceiptError(
      "conflict",
      "This OTP was reserved by a different verification operation",
    );
  }
  if (Date.parse(row.expires_at) <= nowMs) {
    throw new OtpVerificationReceiptError(
      "expired",
      "OTP verification recovery window expired",
    );
  }
  if (![RECEIPT_PENDING, RECEIPT_COMPLETE].includes(row.status_code ?? -1)) {
    throw new OtpVerificationReceiptError(
      "conflict",
      "OTP verification receipt has an invalid state",
    );
  }
  return {
    key: row.key,
    payload,
    completed: row.status_code === RECEIPT_COMPLETE,
    created: false,
  };
}

export async function findOtpVerificationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  payload: OtpVerificationReceiptPayload;
  nowMs?: number;
}): Promise<OtpVerificationReceipt | null> {
  const nowMs = options.nowMs ?? Date.now();
  const key = await otpVerificationReceiptKey(options.payload.verification_id);
  const existing = await readReceipt(options.db, key);
  return existing ? classifyReceipt(existing, options.payload, nowMs) : null;
}

/** Reserve the exact operation before changing the one-use OTP row. */
export async function reserveOtpVerificationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  payload: OtpVerificationReceiptPayload;
  nowMs?: number;
}): Promise<OtpVerificationReceipt> {
  const nowMs = options.nowMs ?? Date.now();
  const existing = await findOtpVerificationReceipt(options);
  if (existing) return existing;
  const key = await otpVerificationReceiptKey(options.payload.verification_id);
  const { data, error } = await options.db
    .from("idempotency_keys")
    .insert({
      key,
      method: RECEIPT_METHOD,
      path: RECEIPT_PATH,
      response: options.payload,
      status_code: RECEIPT_PENDING,
      expires_at: new Date(nowMs + RECEIPT_TTL_MS).toISOString(),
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
  throw new OtpVerificationReceiptError(
    "unavailable",
    (error as DbError)?.message ??
      "OTP verification receipt reservation failed",
  );
}

export async function completeOtpVerificationReceipt(options: {
  // deno-lint-ignore no-explicit-any
  db: any;
  receipt: OtpVerificationReceipt;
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
  if (!error && data?.length === 1) return;
  const winner = await readReceipt(options.db, options.receipt.key);
  if (
    winner?.status_code === RECEIPT_COMPLETE &&
    samePayload(winner.response, options.receipt.payload)
  ) return;
  throw new OtpVerificationReceiptError(
    "unavailable",
    (error as DbError)?.message ?? "OTP verification receipt completion failed",
  );
}

/**
 * Reconcile a pending winner, then consume and acknowledge exactly once.
 * A pending receipt plus `used=true` proves this operation's prior commit:
 * every live consume path must win this immutable per-OTP receipt first.
 */
export async function reconcileOtpVerification(options: {
  receipt: OtpVerificationReceipt;
  nowMs?: number;
  loadOtp: () => Promise<ReceiptOtpRow | null>;
  consumeOtp: (otp: ReceiptOtpRow, nowIso: string) => Promise<boolean>;
  complete: () => Promise<void>;
}): Promise<"verified" | "expired"> {
  if (options.receipt.completed) return "verified";
  const nowMs = options.nowMs ?? Date.now();
  const otp = await options.loadOtp();
  if (!otp || otp.id !== options.receipt.payload.verification_id) {
    throw new OtpVerificationReceiptError(
      "unavailable",
      "Reserved OTP verification could not be reconciled",
    );
  }
  if (otp.used) {
    await options.complete();
    return "verified";
  }
  if (Date.parse(otp.expires_at) <= nowMs) return "expired";

  const consumed = await options.consumeOtp(otp, new Date(nowMs).toISOString());
  if (!consumed) {
    const reconciled = await options.loadOtp();
    if (!reconciled?.used) {
      throw new OtpVerificationReceiptError(
        "unavailable",
        "OTP consumption outcome could not be reconciled",
      );
    }
  }
  await options.complete();
  return "verified";
}
