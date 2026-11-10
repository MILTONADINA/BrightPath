/**
 * Autofill policy for high-impact form fields (feature-40 FR-011,
 * BP-UX-FORM-INPUT-001). Browser autofill must never select a role, consent,
 * payer/guardian link or destructive confirmation. Those fields always get
 * `autocomplete="off"`; every other field keeps its own specific token.
 */

export type FormFieldKind =
  'role' | 'consent' | 'payer_link' | 'destructive_confirmation' | 'ordinary';

const NEVER_AUTOFILL: ReadonlySet<FormFieldKind> = new Set<FormFieldKind>([
  'role',
  'consent',
  'payer_link',
  'destructive_confirmation',
]);

export function isNeverAutofill(kind: FormFieldKind): boolean {
  return NEVER_AUTOFILL.has(kind);
}

/**
 * Returns the `autocomplete` token for a field. Protected kinds always return
 * `off` regardless of the token the caller would otherwise choose.
 */
export function autofillTokenFor(kind: FormFieldKind, token: string): string {
  return isNeverAutofill(kind) ? 'off' : token;
}
