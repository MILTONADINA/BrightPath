/**
 * The ONE normaliser for every abuse-budget identifier (INV-SEC-106): Unicode
 * NFKC (composed, decomposed, full-width and compatibility forms become one),
 * surrounding whitespace removed after NFKC (it can create whitespace), then
 * lower-cased, with a mailbox's local-part +tag removed (INV-SEC-198). Every
 * budget key builder calls this; none may fold on its own. Budget keys ONLY:
 * never use this result for delivery, account lookup or ownership evidence.
 */
export function normalizeBudgetIdentifier(value: string): string {
  const normalized = normalizeMailboxIdentifier(value);
  const at = normalized.indexOf('@');
  const plus = normalized.indexOf('+');
  if (
    at > 0 &&
    at < normalized.length - 1 &&
    at === normalized.lastIndexOf('@') &&
    plus > 0 &&
    plus < at
  ) {
    return normalized.slice(0, plus) + normalized.slice(at);
  }
  return normalized;
}

/** Existing mailbox spelling normalization, retaining tags for identity/delivery. */
export function normalizeMailboxIdentifier(value: string): string {
  return (value ?? '').normalize('NFKC').trim().toLowerCase();
}
