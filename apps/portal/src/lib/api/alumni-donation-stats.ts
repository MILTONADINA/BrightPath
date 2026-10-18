/**
 * GET /alumni/donations/stats — the donation aggregate the Alumni Donations
 * cards read.
 *
 * Split out of `alumni.ts` (300-line cap) when the payload was re-typed.
 *
 * INV-MONEY-002: `totalAmount` and every `amountsByCurrency[].amount` are exact
 * decimal STRINGS — AlumniStatsService builds them with
 * `Prisma.Decimal.toFixed(2)` and returns the literal `'0.00'` for an empty
 * tenant. The old declaration said `number`, which typed away both the string
 * AND the deliberate `null` the service returns when the gifts span more than
 * one denomination. Readers must parse (`parseStoredFeeNumber`) before any
 * arithmetic — dividing the raw field relies on JS string coercion and breaks
 * the moment the value is null.
 */

import { backendApi } from './backendApi';

export interface AlumniDonationStats {
  totalDonations: number;
  /** Exact decimal string; `null` when the gifts span >1 currency. */
  totalAmount: string | null;
  /** Unit of `totalAmount`; `null` when mixed or unknown. */
  currency: string | null;
  mixedCurrency: boolean;
  unknownCurrency: boolean;
  /** Per-denomination breakdown — the only complete answer when mixed. */
  amountsByCurrency: Array<{ currency: string | null; amount: string }>;
  byType: {
    monetary: number;
    inKind: number;
    scholarship: number;
    infrastructure: number;
    other: number;
  };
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
