/**
 * Feature 79 FR-006 / FR-007 - plain-text context.
 *
 * Plain text is NOT sanitised by stripping characters with a regular
 * expression: React encodes every text child for its HTML context on render,
 * and the backend is the authoritative validator. A lossy strip of `<`, `>`,
 * `javascript:` or `on...=` would corrupt legitimate prose ("Form 4 < Form 5",
 * "x=1") and still not make any other context (URL, CSS, attribute) safe.
 *
 * The only client normalisation is the removal of characters that have no
 * place in typed text: C0 controls other than TAB/LF/CR, DEL, the C1 range
 * and bidi override/isolate marks used to disguise text. `<b>` stays `<b>` and
 * is rendered as the four visible characters. Rich text has its own
 * allowlisted, versioned sanitizer on the backend; URLs use `safe-url.ts`.
 */
export const PLAIN_TEXT_POLICY_VERSION = 'f79-plain-text-1';

// eslint-disable-next-line no-control-regex
const NON_TEXT_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

/** Remove non-text control characters; never trims (safe on every keystroke). */
export function stripControlCharacters(input: string): string {
  if (typeof input !== 'string') return '';
  return input.replace(NON_TEXT_CHARACTERS, '');
}

/** Submit-time plain-text normalisation: control removal plus trim. */
export function normalizePlainText(input: string): string {
  return stripControlCharacters(input).trim();
}
