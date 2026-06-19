// HMAC auth for process-notifications — extracted so it can be unit-tested
// offline (Deno) without booting the edge runtime or hitting Supabase.
//
// FAIL CLOSED contract (R4-12):
//   - secret unset                  -> { status: 503 } (Authentication not configured)
//   - missing x-signature header     -> { status: 401, error: "Missing signature" }
//   - missing x-timestamp header     -> { status: 401, error: "Missing timestamp" }
//   - malformed / wrong signature    -> { status: 401, error: "Invalid signature" }
//   - non-numeric timestamp          -> { status: 401, error: "Invalid timestamp" }
//   - timestamp outside +/-300s      -> { status: 401, error: "Request expired" }
//   - valid + fresh                  -> { ok: true }

export type HmacAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

const REPLAY_WINDOW_SECONDS = 300;

/**
 * Verify the HMAC signature over `${timestamp}.${body}` using SHA-256.
 * Never throws: a malformed (non-base64) signature resolves to "invalid",
 * never to a bypass.
 */
export async function verifyHmacAuth(
  secret: string | undefined,
  signature: string | null,
  timestamp: string | null,
  body: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<HmacAuthResult> {
  // Secret is mandatory — refuse all requests if it is not configured.
  if (!secret) {
    return { ok: false, status: 503, error: "Authentication not configured" };
  }
  // Signature + timestamp are mandatory on every request.
  if (!signature) {
    return { ok: false, status: 401, error: "Missing signature" };
  }
  if (!timestamp) {
    return { ok: false, status: 401, error: "Missing timestamp" };
  }

  const payload = `${timestamp}.${body}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  let valid = false;
  try {
    const signatureBytes = Uint8Array.from(
      atob(signature),
      (c) => c.charCodeAt(0),
    );
    valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      encoder.encode(payload),
    );
  } catch {
    valid = false;
  }

  if (!valid) {
    return { ok: false, status: 401, error: "Invalid signature" };
  }

  // Replay protection: reject non-numeric (parseInt -> NaN would otherwise
  // slip past Math.abs(NaN) > window === false) and stale/future timestamps.
  const requestTime = parseInt(timestamp, 10);
  if (!Number.isFinite(requestTime)) {
    return { ok: false, status: 401, error: "Invalid timestamp" };
  }
  if (Math.abs(nowSeconds - requestTime) > REPLAY_WINDOW_SECONDS) {
    return { ok: false, status: 401, error: "Request expired" };
  }

  return { ok: true };
}
