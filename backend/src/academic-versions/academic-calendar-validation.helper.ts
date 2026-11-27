/**
 * Draft validation for a school calendar version (FR-003, FR-004). Every problem is
 * reported at once so the editor sees the full list; nothing here writes.
 */

export interface CalendarTermInput {
  term_no: number;
  label: string;
  starts_on: string;
  ends_on: string;
}

export type CalendarDraftErrorCode =
  | 'NO_TERMS'
  | 'TERM_NO_DUPLICATE'
  | 'TERM_DATES_REVERSED'
  | 'TERM_OUTSIDE_YEAR'
  | 'TERMS_OVERLAP';

export interface CalendarDraftError {
  code: CalendarDraftErrorCode;
  term_no: number | null;
  other_term_no?: number;
}

/** YYYY-MM-DD strings compare correctly as text. */
export function validateCalendarTerms(
  terms: CalendarTermInput[],
  year: { start: string; end: string },
): CalendarDraftError[] {
  const errors: CalendarDraftError[] = [];
  if (terms.length === 0) {
    errors.push({ code: 'NO_TERMS', term_no: null });
    return errors;
  }
  const seen = new Set<number>();
  for (const term of terms) {
    if (seen.has(term.term_no)) {
      errors.push({ code: 'TERM_NO_DUPLICATE', term_no: term.term_no });
    }
    seen.add(term.term_no);
    if (term.ends_on < term.starts_on) {
      errors.push({ code: 'TERM_DATES_REVERSED', term_no: term.term_no });
    }
    if (term.starts_on < year.start || term.ends_on > year.end) {
      errors.push({ code: 'TERM_OUTSIDE_YEAR', term_no: term.term_no });
    }
  }
  for (let i = 0; i < terms.length; i += 1) {
    for (let j = i + 1; j < terms.length; j += 1) {
      const a = terms[i];
      const b = terms[j];
      if (a.starts_on <= b.ends_on && b.starts_on <= a.ends_on) {
        errors.push({
          code: 'TERMS_OVERLAP',
          term_no: a.term_no,
          other_term_no: b.term_no,
        });
      }
    }
  }
  return errors;
}
