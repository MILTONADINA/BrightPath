/**
 * INV-TIME-001 — the generation day stamped on an official academic document.
 *
 * THE BUG: generate-report-card's footer rendered
 *
 *     new Date().toLocaleDateString("en-US", { year, month, day })
 *
 * with no `timeZone`, so the day came from the Deno edge runtime's zone (UTC).
 * A report card produced at 01:00 EAT on 22 Aug for a Nairobi school printed
 * "Generated on August 21, 2026" — a dated academic record carrying a day the
 * school was never on. The rule is the same one the backend's own report-card
 * PDF already follows (report-cards-pdf.service.ts:180): a school day comes
 * from the tenant's configured IANA timezone.
 *
 * This lives in its own module (not index.ts) because index.ts calls `serve()`
 * at import time — a test that imported it would boot an HTTP listener, so the
 * behaviour could only ever be asserted against source text.
 */

/**
 * Format `at` as a long-form calendar day in `timeZone`.
 *
 * Returns `null` when the stored zone is unusable — `Intl.DateTimeFormat`
 * throws `RangeError` on an unknown IANA id — so the caller FAILS CLOSED
 * rather than silently substituting UTC or the host zone. There is no
 * defensible default: a document dated in the wrong zone is worse than a
 * document that was not produced.
 */
export function formatGeneratedOn(at: Date, timeZone: unknown): string | null {
  if (typeof timeZone !== "string" || timeZone.trim().length === 0) return null;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone.trim(),
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(at);
  } catch {
    return null;
  }
}
