/**
 * INV-SEC-044 (same class as test-whatsapp-connection): the phone-number id is
 * tenant-configurable (`tenants.settings.whatsapp.phone_number_id`). Interpolated
 * raw, `/`, `?`, `#` or `..` in it re-aims the authenticated Graph request at a
 * different path; encoding keeps it a single path segment. The origin and
 * version are literals, so the host can never change.
 */
export const GRAPH_ORIGIN = "https://graph.facebook.com";

export function buildWhatsAppMessagesUrl(
  apiVersion: string,
  phoneNumberId: string,
): string {
  // URL parsing collapses a segment that is exactly "." or ".." (even when
  // percent-encoded), which would drop the id from the path: refuse it.
  if (phoneNumberId === "." || phoneNumberId === "..") {
    throw new Error("Invalid WhatsApp phone number id");
  }
  // encodeURIComponent leaves "." untouched, so a bare ".." segment would still
  // be dot-normalised by URL parsing; encode dots explicitly.
  const segment = encodeURIComponent(phoneNumberId).replaceAll(".", "%2E");
  return `${GRAPH_ORIGIN}/${apiVersion}/${segment}/messages`;
}
