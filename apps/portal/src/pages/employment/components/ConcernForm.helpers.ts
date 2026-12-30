import type { ConcernDraft, FieldError } from './ConcernForm';

export const EMPTY_DRAFT: ConcernDraft = { kind: null, category: null, reference: '', urgency: null, summary: '' };

/**
 * Email, international phone number, or an unbroken run of 7+ digits (national
 * ID, phone, staff or student numbers). Dates such as 2026-11-12 stay allowed.
 */
const IDENTIFIER_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+|\+\d[\d\s-]{6,}\d|\d{7,}/;

export function looksLikeIdentifier(value: string): boolean {
  return IDENTIFIER_PATTERN.test(value);
}

export function validateDraft(d: ConcernDraft): FieldError[] {
  const errors: FieldError[] = [];
  if (!d.kind) return [{ field: 'concern-kind', message: 'Choose what you want to report' }];
  if (d.kind === 'complaint') {
    if (!d.category) errors.push({ field: 'complaint-category', message: 'Choose what the complaint is about' });
    const ref = d.reference.trim();
    if (!ref) errors.push({ field: 'complaint-reference', message: 'Add a short reference you will recognise' });
    else if (looksLikeIdentifier(ref)) {
      errors.push({ field: 'complaint-reference', message: 'Remove email addresses, phone numbers or ID numbers from the reference' });
    }
  } else {
    if (!d.urgency) errors.push({ field: 'safeguarding-urgency', message: 'Say whether anyone may be in danger now' });
    const s = d.summary.trim();
    if (!s) errors.push({ field: 'safeguarding-summary', message: 'Add a short summary' });
    else if (looksLikeIdentifier(s)) {
      errors.push({ field: 'safeguarding-summary', message: 'Remove email addresses, phone numbers or ID numbers from the summary' });
    }
  }
  return errors;
}
