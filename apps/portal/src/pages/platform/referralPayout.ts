/**
 * Referral partner payout settlement.
 *
 * BrightPath has NO referral payout provider route — there is no backend
 * `/platform/referrals/*` endpoint, no ledger entry, and no transfer API. The
 * platform-admin screen therefore cannot *make* a payment; the only honest
 * action it can offer is RECORDING a transfer an operator already completed
 * out of band (bank, M-Pesa B2C, …).
 *
 * That means the liability must be MOVED, never erased: `pending_payout` drops
 * by exactly the settled amount, `total_paid` rises by the same amount, and an
 * immutable settlement record carrying the external transfer reference is
 * appended. Zeroing `pending_payout` with no counter-entry destroyed the audit
 * trail and left `total_earned` masquerading as "paid".
 */

export interface ReferralPayoutRecord {
  /** Deterministic from partner + reference, so a replay is detectable. */
  id: string;
  /** Settled amount in the explicitly recorded ISO-4217 currency. */
  amount: number;
  currency: string;
  /** External transfer reference — the proof the money actually moved. */
  reference: string;
  /** How the transfer was made (bank transfer, M-Pesa B2C, …). */
  method: string;
  /** ISO timestamp the settlement was recorded. */
  paid_at: string;
  /** Profile id of the platform admin who recorded it. */
  recorded_by: string;
}

export interface PayablePartner {
  id: string;
  currency?: string | null;
  pending_payout: number;
  total_paid?: number;
  payouts?: ReferralPayoutRecord[];
}

export interface RecordPayoutInput {
  amount: number;
  reference: string;
  method: string;
  paidAt: string;
  recordedBy: string;
}

export type RecordPayoutResult<T> =
  | { ok: true; partner: T; settlement: ReferralPayoutRecord }
  | { ok: false; error: string };

/** Money is held to 2dp; float addition alone drifts (0.1 + 0.2). */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeReference(reference: string): string {
  return reference.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function normalizeReferralCurrency(currency: string | null | undefined): string | null {
  const normalized = currency?.trim().toUpperCase() ?? '';
  return /^[A-Z]{3}$/.test(normalized) ? normalized : null;
}

export function formatReferralMoney(
  value: number,
  currency: string | null | undefined,
): string {
  const code = normalizeReferralCurrency(currency);
  if (!code) return 'Currency not recorded';
  return `${code} ${roundMoney(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Validate and apply one settlement. Returns a NEW partner object; the caller
 * persists it. Never mutates its input.
 */
export function recordPartnerPayout<T extends PayablePartner>(
  partner: T,
  input: RecordPayoutInput,
): RecordPayoutResult<T> {
  const currency = normalizeReferralCurrency(partner.currency);
  if (!currency) {
    return {
      ok: false,
      error: 'Record the partner currency before recording a payout.',
    };
  }
  const reference = input.reference.trim();
  if (!reference) {
    return {
      ok: false,
      error:
        'Enter the transfer reference. BrightPath does not move these funds — record the payout you already made.',
    };
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: 'Enter a payout amount greater than zero.' };
  }

  const pending = roundMoney(partner.pending_payout || 0);
  const amount = roundMoney(input.amount);
  if (amount > pending) {
    return {
      ok: false,
      error: `Payout of ${formatReferralMoney(amount, currency)} exceeds the ${formatReferralMoney(pending, currency)} pending balance.`,
    };
  }

  const existing = partner.payouts ?? [];
  const key = normalizeReference(reference);
  if (existing.some((p) => normalizeReference(p.reference) === key)) {
    // Idempotency: a double-click / retry must not settle the same transfer twice.
    return {
      ok: false,
      error: `Payout reference "${reference}" is already recorded for this partner.`,
    };
  }

  const settlement: ReferralPayoutRecord = {
    id: `${partner.id}:${key}`,
    amount,
    currency,
    reference,
    method: input.method.trim() || 'Bank transfer',
    paid_at: input.paidAt,
    recorded_by: input.recordedBy,
  };

  return {
    ok: true,
    settlement,
    partner: {
      ...partner,
      pending_payout: roundMoney(pending - amount),
      total_paid: roundMoney((partner.total_paid || 0) + amount),
      payouts: [...existing, settlement],
    },
  };
}
