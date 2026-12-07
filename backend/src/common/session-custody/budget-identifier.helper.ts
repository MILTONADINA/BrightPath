/**
 * The ONE normaliser for every abuse-budget identifier (INV-SEC-106): Unicode
 * NFKC (composed, decomposed, full-width and compatibility forms become one),
 * surrounding whitespace removed after NFKC (it can create whitespace), then
 * lower-cased. Every budget key builder calls this; none may fold on its own,
 * or one mailbox gets several separate budgets. Keyed lookup only: equality of
 * the result is never evidence that two accounts are one person.
 */
export function normalizeBudgetIdentifier(value: string): string {
  return (value ?? '').normalize('NFKC').trim().toLowerCase();
}
