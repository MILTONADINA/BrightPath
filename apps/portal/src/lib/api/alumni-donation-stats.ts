/**
 * GET /alumni/donations/stats — ledger-derived donation totals (feature 44,
 * FR-006, US-44.3, SC-003).
 *
 * Split out of `alumni.ts` (300-line cap).
 *
 * INV-MONEY-002: every `amountsByCurrency[].amount` and `totalAmount` is an
 * exact decimal STRING from the finance ledger. Totals are per currency and
 * never summed across currencies; `totalAmount` is null when more than one
 * currency was proved or the scope was too large to total exactly. Typed
 * legacy amounts never count: they are reported in `unprovedCount`.
 */

import { backendApi } from './backendApi';

export interface AlumniDonationCurrencyTotal {
  currency: string;
  /** Exact decimal string. */
  amount: string;
  count: number;
}

export interface AlumniDonationStats {
  source: 'finance_ledger';
  /** Settled, reconciled finance records. */
  totalDonations: number;
  /** Exact decimal string; `null` when >1 currency or incomplete. */
  totalAmount: string | null;
  /** Unit of `totalAmount`; `null` unless exactly one currency. */
  currency: string | null;
  mixedCurrency: boolean;
  /** Per-currency totals — the only complete answer when mixed. */
  amountsByCurrency: AlumniDonationCurrencyTotal[];
  /** Claims that add nothing (unreconciled, ledger-corrected, legacy). */
  unprovedCount: number;
  unreconciledCount: number;
  ledgerCorrectedCount: number;
  legacyUnverifiedCount: number;
  /** False when the scope was too large to total exactly. */
  complete: boolean;
}

export async function getAlumniDonationStats(
  year?: number,
): Promise<AlumniDonationStats> {
  const { data } = await backendApi.get<AlumniDonationStats>(
    '/alumni/donations/stats',
    { params: { year } },
  );
  return data;
}
