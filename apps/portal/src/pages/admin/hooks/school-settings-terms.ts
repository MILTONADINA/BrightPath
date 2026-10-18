/**
 * Term form shapes for the School Settings academic tab.
 *
 * INV-TRUTH-002 — a displayed figure MUST be derived from the viewer's data.
 * The terms editor used to be seeded with three hardcoded literals ("Term 1",
 * "Term 2", "Term 3", blank dates) and had no hydration path at all, so a
 * school with two or four configured terms was shown three terms it had never
 * created — and pressing "Update Academic Calendar" then created them for real.
 * Term rows are now built from the tenant's own `academic/terms` rows, and
 * carry the row `id` so an existing term is EDITED rather than duplicated.
 */

import type { Term } from "@/hooks/useAcademicData";

export interface TermFormEntry {
  /** Present when this row is an existing term (edit), absent when new. */
  id?: string;
  termNumber: number;
  name: string;
  startDate: string;
  endDate: string;
}

/** ISO date -> the `<input type="date">` value, without inventing a day. */
function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const iso = String(value);
  // Both `2026-01-06` and `2026-01-06T00:00:00.000Z` reduce to the calendar day.
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return match ? match[1] : "";
}

/** Map the tenant's real terms onto the editor's rows, ordered by term number. */
export function toTermFormEntries(
  terms: readonly Term[] | null | undefined,
): TermFormEntry[] {
  if (!terms || terms.length === 0) return [];
  return [...terms]
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
    .map((term, index) => ({
      id: term.id,
      termNumber: term.number ?? index + 1,
      name: term.name ?? "",
      startDate: toDateInputValue(term.start_date),
      endDate: toDateInputValue(term.end_date),
    }));
}

/**
 * The blank rows offered when the tenant has NO academic year and NO terms.
 *
 * This is a form for authoring a new calendar, not a claim about existing data:
 * it is only ever used once both reads have completed and confirmed there is
 * nothing to show. Every field the operator has not filled in stays empty, and
 * `handleUpdateCalendar` skips any row without both dates.
 */
export const NEW_CALENDAR_TERM_SCAFFOLD = (): TermFormEntry[] => [
  { termNumber: 1, name: "Term 1", startDate: "", endDate: "" },
  { termNumber: 2, name: "Term 2", startDate: "", endDate: "" },
  { termNumber: 3, name: "Term 3", startDate: "", endDate: "" },
];
