/**
 * INV-SEC-005 — subscriber PII must not be copied into logs.
 *
 * Phone numbers are the highest-value identifier this platform holds for
 * parents and guardians: they are the M-Pesa/Airtel/MTN wallet handle, the SMS
 * OTP destination and, in most of these markets, the account recovery channel.
 * Once a log line carrying one leaves the process it is shipped to the log
 * aggregator and retained far outside the tenant's data boundary.
 *
 * These helpers are the ONE masking implementation so a caller cannot
 * accidentally reintroduce a raw MSISDN — the SMS module previously masked in
 * one handler and logged verbatim in another thirty lines away.
 */

/**
 * Mask an MSISDN for logging, keeping only the last four digits (the shape
 * already used by the SMS sender's own catch handler, so log lines from the two
 * paths are comparable). Non-digits are preserved so `+254` stays recognisable
 * as a country code.
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '(none)';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 0) return '(none)';
  if (digits.length <= 4) return '*'.repeat(digits.length);
  // Count DIGITS, not characters: a formatted number ('+254 712 345 678') has
  // no run of four consecutive digits, so a lookahead-based mask would leave it
  // almost entirely intact — which is how a masked field still leaks.
  const maskUpTo = digits.length - 4;
  let seen = 0;
  return phone.replace(/\d/g, (digit) => (seen++ < maskUpTo ? '*' : digit));
}

/**
 * Redact anything phone-number-shaped inside free text. Provider error strings
 * routinely echo the destination number back ("Invalid recipient 254712345678"),
 * so a message forwarded to a log must be scrubbed even when the caller already
 * masked the structured field. Runs of 7+ digits (optionally +-prefixed and
 * separated by spaces/dashes/parens) keep only their last four digits.
 */
export function scrubPhoneNumbers(text: string): string {
  return text.replace(/\+?[\d][\d\s\-().]{5,}\d/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 7) return match;
    return maskPhone(match);
  });
}
