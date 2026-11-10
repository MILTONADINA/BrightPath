/**
 * Client-side checks for a calendar draft's terms. These only shape the editor's
 * feedback; the backend re-validates every term and every overlap (FR-003).
 */
export interface TermDraft {
  label: string;
  starts_on: string;
  ends_on: string;
}

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The first problem a draft has, in plain words, or null when it can be saved. */
export function calendarTermsProblem(terms: TermDraft[]): string | null {
  if (terms.length === 0) return 'Add at least one term.';
  for (const [index, term] of terms.entries()) {
    const n = index + 1;
    if (term.label.trim() === '') return `Term ${n} needs a label.`;
    if (!LOCAL_DATE.test(term.starts_on) || !LOCAL_DATE.test(term.ends_on)) {
      return `Term ${n} needs a start and an end date.`;
    }
    if (term.starts_on > term.ends_on) {
      return `Term ${n} ends before it starts.`;
    }
  }
  const sorted = terms
    .map((term, index) => ({ ...term, n: index + 1 }))
    .sort((a, b) => (a.starts_on < b.starts_on ? -1 : a.starts_on > b.starts_on ? 1 : 0));
  for (let i = 1; i < sorted.length; i += 1) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (current.starts_on <= previous.ends_on) {
      return `Term ${previous.n} and term ${current.n} overlap.`;
    }
  }
  return null;
}
