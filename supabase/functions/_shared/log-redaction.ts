/**
 * INV-SEC-005 — logs MUST NOT carry PII.
 *
 * Supabase edge logs are retained and queryable in the dashboard, so a
 * `console.error(\`… failed for ${userRecord.email}\`)` publishes the roster's
 * email addresses to everyone with dashboard access. The RESPONSES in those
 * same branches were already sanitised ("Failed to create user record"), which
 * is what makes the log path an oversight rather than a design.
 *
 * Two things are needed to keep the logs useful without the PII:
 *  - a non-identifying reference for WHICH record failed (`batchRecordRef`), and
 *  - redaction of provider/Postgres error text, which can embed the address it
 *    rejected (`Key (email)=(a@b.example) already exists`).
 */

const EMAIL =
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+/g;
/** E.164-shaped numbers only: a bare digit run is as likely to be an id. */
const PHONE = /\+\d[\d\s().-]{6,}\d/g;

function messageOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message;
  if (value && typeof value === "object" && "message" in value) {
    return String((value as { message: unknown }).message);
  }
  return String(value);
}

/** Strip email addresses and phone numbers from text bound for a log sink. */
export function redactPii(value: unknown): string {
  return messageOf(value)
    .replace(EMAIL, "[redacted-email]")
    .replace(PHONE, "[redacted-phone]");
}

/**
 * A stable, non-identifying reference to one record of a submitted batch, so a
 * failure can still be traced back to the row the caller sent.
 */
export function batchRecordRef(index: number): string {
  return `record #${index + 1}`;
}
