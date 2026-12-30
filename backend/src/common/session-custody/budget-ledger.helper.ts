/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123: request-scoped ledger of the budget
 * counters one sign-in or ceremony attempt has charged, so the attempt can give
 * them back.
 *
 * - A refusal by a narrower budget (the (identifier, address) pair) hands back
 *   every WIDER counter an earlier guard already charged for the same request
 *   (address, identifier ceiling, global): a refused attempt never consumes a
 *   budget that unrelated callers share.
 * - A successful sign-in hands back everything: successes never consume.
 *
 * A failed give-back leaves the counter over-charged (conservative) and is
 * logged by name only; it never changes the caller's answer.
 */
import { Logger } from '@nestjs/common';

export type BudgetRank = 'pair' | 'address' | 'ceiling' | 'global';

const RANKS: Record<BudgetRank, number> = {
  pair: 0,
  address: 1,
  ceiling: 2,
  global: 3,
};

export interface LedgerEntry {
  readonly rank: BudgetRank;
  readonly release: () => Promise<void>;
}

const LEDGER = Symbol.for('bp.budget.ledger');
const logger = new Logger('BudgetLedger');

type Carrier = { [LEDGER]?: LedgerEntry[] };

export function recordCharge(req: object, entry: LedgerEntry): void {
  const carrier = req as Carrier;
  (carrier[LEDGER] ??= []).push(entry);
}

/** Gives back the recorded charges ranked wider than `above` (all when omitted). */
export async function releaseCharges(
  req: object,
  above?: BudgetRank,
): Promise<void> {
  const carrier = req as Carrier;
  const entries = carrier[LEDGER] ?? [];
  const keep: LedgerEntry[] = [];
  for (const entry of entries) {
    if (above !== undefined && RANKS[entry.rank] <= RANKS[above]) {
      keep.push(entry);
      continue;
    }
    try {
      await entry.release();
    } catch {
      logger.warn(`budget give-back failed: rank=${entry.rank}`);
    }
  }
  carrier[LEDGER] = keep;
}
