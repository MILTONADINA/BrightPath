/**
 * features/feature-19 FR-019.a (ledger BM-164): how often an obligation batch
 * may bill a fee line. `fee_structures.billing_frequency` is free text, so only
 * the spellings the product writes are read; anything else is UNSUPPORTED and
 * is never billed by guesswork.
 */
export type BillingPeriod = 'YEAR' | 'TERM' | 'UNSUPPORTED';

const YEARLY: ReadonlySet<string> = new Set(['annual', 'one_time', 'one_off']);
const TERMLY: ReadonlySet<string> = new Set(['per_term', 'termly', 'term']);

export function billingPeriod(frequency: string): BillingPeriod {
  const spelled = frequency.trim().toLowerCase().replace(/-/g, '_');
  if (YEARLY.has(spelled)) return 'YEAR';
  return TERMLY.has(spelled) ? 'TERM' : 'UNSUPPORTED';
}
