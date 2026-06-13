// WhatsApp webhook verification helpers — extracted so they can be unit-tested
// offline (Deno) without booting the edge runtime or hitting Supabase.
//
// FAIL CLOSED contract (R6-34):
//   GET subscription verification:
//     - WHATSAPP_VERIFY_TOKEN unset      -> { ok: false, status: 503 }  (refuse — no
//                                            hardcoded public fallback that anyone reading
//                                            the repo could replay against Meta's challenge)
//     - mode !== "subscribe"             -> { ok: false, status: 403 }
//     - token mismatch                   -> { ok: false, status: 403 }  (constant-time compare)
//     - valid                            -> { ok: true, challenge }
//
//   POST X-Hub-Signature-256 verification:
//     - WHATSAPP_APP_SECRET unset        -> { ok: false, status: 503 }
//     - missing signature header         -> { ok: false, status: 403 }
//     - signature mismatch               -> { ok: false, status: 403 }  (constant-time compare)
//     - valid                            -> { ok: true }

export type GetVerifyResult =
  | { ok: true; challenge: string | null }
  | { ok: false; status: 403 | 503; error: string };

export type PostVerifyResult =
  | { ok: true }
  | { ok: false; status: 403 | 503; error: string };

/**
 * Constant-time string equality. Avoids the early-exit timing side-channel of
 * `a === b` / `a !== b`, which leaks how many leading bytes of a forged token or
 * signature match. Mirrors `_shared/webauthn.ts#timingSafeEqualStr`.
 *
 * Comparing lengths up front is itself a (length-only) side-channel, so we fold
 * the length difference into the accumulator and always scan the full expected
 * value rather than returning early.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) {
    // a.charCodeAt(i) is NaN past the end of `a`; `NaN | 0 === 0`, but since the
    // length XOR above is already non-zero in that case the result stays !== 0.
    diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify a Meta WhatsApp GET subscription challenge.
 *
 * The verify token is MANDATORY: if `configuredToken` is unset we refuse with
 * 503 rather than falling back to a hardcoded literal (which, being committed in
 * source, anyone could use to confirm a webhook subscription in production).
 */
export function verifyGetSubscription(
  configuredToken: string | undefined,
  mode: string | null,
  token: string | null,
  challenge: string | null,
): GetVerifyResult {
  if (!configuredToken) {
    return { ok: false, status: 503, error: "Verify token not configured" };
  }
  if (mode !== "subscribe" || token === null) {
    return { ok: false, status: 403, error: "Verification failed" };
  }
  if (!timingSafeEqual(token, configuredToken)) {
    return { ok: false, status: 403, error: "Verification failed" };
  }
  return { ok: true, challenge };
}

/**
 * Verify a Meta WhatsApp POST X-Hub-Signature-256 over the raw request body.
 *
 * Never throws: a malformed signature resolves to "invalid", never to a bypass.
 */
export async function verifyPostSignature(
  appSecret: string | undefined,
  signature: string | null,
  body: string,
): Promise<PostVerifyResult> {
  if (!appSecret) {
    return { ok: false, status: 503, error: "Webhook secret not configured" };
  }
  if (!signature) {
    return { ok: false, status: 403, error: "Missing signature" };
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  const expectedSignature =
    "sha256=" +
    Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

  if (!timingSafeEqual(signature, expectedSignature)) {
    return { ok: false, status: 403, error: "Invalid signature" };
  }
  return { ok: true };
}
