import {
  meetsWebhookSecretFloor,
  normalizeWebhookSecret,
} from "../_shared/mpesa-webhook-secret.ts";

/** Resolve a pre-configured, secret-bearing callback URL sent to Daraja. */
export function resolveMpesaCallbackUrl(
  configuredUrl: string | undefined,
  webhookSecret: string | undefined,
): string | null {
  const raw = configuredUrl?.trim();
  // R-M1: the webhook answers 503 for a secret below the floor, so never
  // register a callback URL built from one.
  if (!raw || !meetsWebhookSecretFloor(webhookSecret)) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  const queryTarget = segments.slice(-3).join("/") ===
    "functions/v1/mpesa-webhook";
  const pathTarget = segments.slice(-4, -1).join("/") ===
    "functions/v1/mpesa-webhook";
  if (!queryTarget && !pathTarget) return null;

  // Deliberately STRICTER than mpesa-webhook: the webhook takes the first
  // NON-EMPTY of `s`, `secret` and the trailing path segment, but here an
  // explicitly-present `s` wins over `secret`, and either query value wins over
  // the trailing path secret. So a URL with an empty `s`, such as
  // `...?s=&secret=valid` or `.../valid-path-secret?s=`, is refused here even
  // though the webhook would accept it; registering only unambiguous URLs is
  // safe, accepting one the webhook rejects would not be.
  const querySecret = url.searchParams.get("s") ??
    url.searchParams.get("secret");
  const pathSecret = pathTarget ? segments.at(-1) : null;
  const presentedSecret = querySecret ?? pathSecret;
  if (!presentedSecret?.trim() || presentedSecret !== normalizeWebhookSecret(webhookSecret)) {
    return null;
  }

  return raw;
}
