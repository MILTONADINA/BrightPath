/**
 * Feature 40 FR-011 (BP-UX-FORM-INPUT-001): autofill and label policy.
 *
 * Autofill MUST NOT select a role, consent, payer/guardian link or
 * destructive confirmation. Guardian email and payer email carry DISTINCT
 * `autocomplete` section tokens so a browser cannot cross-fill them. Labels
 * and required rules MUST stay understandable with colour removed (a textual
 * required marker, never colour or an asterisk alone).
 *
 * Pure; the portal mirrors this table (apps/portal/src/lib/ux/autofill-policy.ts)
 * and the D3 Vitest anchor checks the rendered attributes.
 */

export const UX_AUTOFILL_PROTECTED_KINDS = [
  'role',
  'consent',
  'payer_link',
  'guardian_link',
  'destructive_confirmation',
] as const;
export type UxAutofillProtectedKind =
  (typeof UX_AUTOFILL_PROTECTED_KINDS)[number];

export type UxFieldKind =
  | UxAutofillProtectedKind
  | 'guardian_email'
  | 'payer_email'
  | 'person_given_name'
  | 'person_family_name'
  | 'person_full_name'
  | 'phone'
  | 'address_line'
  | 'free_text';

/** The one autocomplete token each kind may render. */
export const UX_AUTOCOMPLETE_TOKENS: Readonly<Record<UxFieldKind, string>> =
  Object.freeze({
    role: 'off',
    consent: 'off',
    payer_link: 'off',
    guardian_link: 'off',
    destructive_confirmation: 'off',
    guardian_email: 'section-guardian email',
    payer_email: 'section-payer email',
    person_given_name: 'given-name',
    person_family_name: 'family-name',
    person_full_name: 'name',
    phone: 'tel',
    address_line: 'street-address',
    free_text: 'off',
  });

export function autocompleteTokenFor(kind: UxFieldKind): string {
  return UX_AUTOCOMPLETE_TOKENS[kind];
}

export interface UxRenderedField {
  name: string;
  kind: UxFieldKind;
  /** The autocomplete attribute actually rendered (undefined = browser default). */
  autocomplete: string | undefined;
  label: string;
  required: boolean;
  /** Visible required marker text, e.g. "(required)". */
  required_text?: string;
}

export type UxFormInputViolation =
  | { field: string; rule: 'autofill_on_protected_field' }
  | { field: string; rule: 'shared_contact_token' }
  | { field: string; rule: 'required_not_textual' }
  | { field: string; rule: 'missing_label' };

const TEXTUAL_REQUIRED = /\b(required|must be filled)\b/i;

/**
 * Audit a rendered form. A protected field must render `autocomplete="off"`
 * explicitly (absence lets the browser autofill). Guardian and payer emails
 * must not share a token.
 */
export function auditFormInputs(
  fields: readonly UxRenderedField[],
): UxFormInputViolation[] {
  const v: UxFormInputViolation[] = [];
  const tokens = new Map<string, UxFieldKind>();
  for (const f of fields) {
    if (
      (UX_AUTOFILL_PROTECTED_KINDS as readonly string[]).includes(f.kind) &&
      f.autocomplete !== 'off'
    ) {
      v.push({ field: f.name, rule: 'autofill_on_protected_field' });
    }
    if (f.kind === 'guardian_email' || f.kind === 'payer_email') {
      const token = f.autocomplete ?? '';
      const other = tokens.get(token);
      if (token === '' || token === 'email' || (other && other !== f.kind)) {
        v.push({ field: f.name, rule: 'shared_contact_token' });
      }
      tokens.set(token, f.kind);
    }
    if (!f.label || f.label.trim() === '')
      v.push({ field: f.name, rule: 'missing_label' });
    if (
      f.required &&
      !TEXTUAL_REQUIRED.test(`${f.label} ${f.required_text ?? ''}`)
    ) {
      v.push({ field: f.name, rule: 'required_not_textual' });
    }
  }
  return v;
}
