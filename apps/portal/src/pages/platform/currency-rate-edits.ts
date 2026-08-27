/**
 * Which edited exchange rates may be written, and which must be refused.
 *
 * The screen this serves used to seed nine hand-typed rates into state and let
 * "Save Changes" persist them. Nothing may now be written that the operator did
 * not type, and nothing may be written that is not a rate: a blank field stays
 * "Not set" rather than becoming 0, which would silently value a currency at
 * nothing everywhere the platform converts.
 */

export interface RateEditRow {
  code: string;
  /** The stored rate as a string, or null when none has ever been recorded. */
  rate: string | null;
  /** The operator's in-progress text. */
  draft: string;
}

/**
 * Mirrors UpsertCurrencyRateDto's `@Matches` — Decimal(10,6), positive.
 *
 * R120-30: the comment claimed Decimal(10,6) while the pattern only bounded the
 * 6 decimal places — the integer part was an unbounded `\d+`, so a mistyped
 * rate of 10000+ was posted, overflowed the column and came back as a 500 with
 * no field named. Both halves of the column are bounded here now: at most 4
 * integer digits (< 10000) and at most 6 decimal places.
 */
const RATE_PATTERN = /^\d{1,4}(\.\d{1,6})?$/;

export function isValidRate(value: string): boolean {
  const trimmed = value.trim();
  // This exact decimal string later scales ledger money. Positivity therefore
  // stays lexical too: after the shape check, any non-zero digit means > 0.
  return RATE_PATTERN.test(trimmed) && /[1-9]/.test(trimmed);
}

export interface RateEditPlan {
  /** Rates to PUT — changed, non-empty and valid. */
  edits: Array<{ from: string; rate: string }>;
  /** Codes whose draft is non-empty but not a rate. Save must not proceed. */
  invalid: string[];
}

export function planRateEdits(
  rows: readonly RateEditRow[],
  quoteCurrency: string,
): RateEditPlan {
  const edits: RateEditPlan["edits"] = [];
  const invalid: string[] = [];

  for (const row of rows) {
    // The quote currency's rate into itself is 1 by definition; it is never
    // stored and never editable.
    if (row.code === quoteCurrency) continue;
    const draft = row.draft.trim();
    if (draft === "") continue;
    if (!isValidRate(draft)) {
      invalid.push(row.code);
      continue;
    }
    // Unchanged drafts are skipped so a plain "Save Changes" does not restamp
    // every rate with today's effective_date.
    if (draft === (row.rate ?? "")) continue;
    edits.push({ from: row.code, rate: draft });
  }

  return { edits, invalid };
}
