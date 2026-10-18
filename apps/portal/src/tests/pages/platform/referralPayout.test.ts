import { describe, it, expect } from 'vitest';
import {
  recordPartnerPayout,
  formatReferralMoney,
  type ReferralPayoutRecord,
} from '@/pages/platform/referralPayout';

// Tagged, mutually distinct amounts: no assertion below can pass by picking up
// the wrong field (earned 90_000 / pending 12_500 / paid 3_000 share no digits
// with each other's totals).
const basePartner = {
  id: 'partner-tagged-1',
  currency: 'USD',
  name: 'Tagged Partner',
  total_earned: '90000.00',
  pending_payout: '12500.00',
  total_paid: '3000.00',
  payouts: [] as ReferralPayoutRecord[],
};

const input = {
  amount: '12500.00',
  reference: 'QK72HD8P1L',
  method: 'Bank transfer',
  paidAt: '2026-08-15T09:00:00.000Z',
  recordedBy: 'admin-1',
};

describe('recordPartnerPayout — the liability moves, it is never erased', () => {
  it('moves the settled amount from pending to paid and records the transfer reference', () => {
    const result = recordPartnerPayout(basePartner, input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.partner.pending_payout).toBe('0.00');
    // 3_000 already paid + 12_500 settled now.
    expect(result.partner.total_paid).toBe('15500.00');
    // Earned is untouched — it is not a settlement figure.
    expect(result.partner.total_earned).toBe('90000.00');

    expect(result.partner.payouts).toHaveLength(1);
    const settlement = result.partner.payouts![0];
    expect(settlement.amount).toBe('12500.00');
    expect(settlement.currency).toBe('USD');
    expect(settlement.reference).toBe('QK72HD8P1L');
    expect(settlement.method).toBe('Bank transfer');
    expect(settlement.paid_at).toBe('2026-08-15T09:00:00.000Z');
    expect(settlement.recorded_by).toBe('admin-1');
  });

  it('never mutates the partner it was given', () => {
    const result = recordPartnerPayout(basePartner, input);
    expect(result.ok).toBe(true);
    expect(basePartner.pending_payout).toBe('12500.00');
    expect(basePartner.total_paid).toBe('3000.00');
    expect(basePartner.payouts).toHaveLength(0);
  });

  it('REGRESSION: refuses to clear the balance without a transfer reference', () => {
    const result = recordPartnerPayout(basePartner, { ...input, reference: '   ' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('transfer reference');
  });

  it('REGRESSION: refuses a second settlement of the same transfer reference (idempotency)', () => {
    const first = recordPartnerPayout(basePartner, { ...input, amount: '2500.00' });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.partner.pending_payout).toBe('10000.00');

    // Same reference, lower-cased + padded: still the same transfer.
    const replay = recordPartnerPayout(first.partner, {
      ...input,
      amount: '2500.00',
      reference: '  qk72hd8p1l ',
    });
    expect(replay.ok).toBe(false);
    if (replay.ok) return;
    expect(replay.error).toContain('already recorded');
  });

  it('REGRESSION: refuses to settle more than the pending balance', () => {
    const result = recordPartnerPayout(basePartner, { ...input, amount: '12500.01' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('exceeds');
  });

  it('refuses zero, negative, non-decimal and over-precision amounts', () => {
    for (const amount of ['0', '-1', 'NaN', 'Infinity', '0.001']) {
      const result = recordPartnerPayout(basePartner, { ...input, amount });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('greater than zero');
    }
  });

  it('PRESERVATION: a valid partial payout leaves the remainder pending', () => {
    const result = recordPartnerPayout(basePartner, { ...input, amount: '500.00', reference: 'PART-1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.partner.pending_payout).toBe('12000.00');
    expect(result.partner.total_paid).toBe('3500.00');
    expect(result.partner.payouts).toHaveLength(1);
  });

  it('PRESERVATION: a partner with no prior payout history settles cleanly', () => {
    const fresh = { id: 'partner-fresh', currency: 'GHS', pending_payout: '400.00' };
    const result = recordPartnerPayout(fresh, { ...input, amount: '400.00', reference: 'FRESH-1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.partner.total_paid).toBe('400.00');
    expect(result.partner.pending_payout).toBe('0.00');
  });

  it('keeps two-decimal money exact across repeated settlements', () => {
    const cents = { id: 'partner-cents', currency: 'USD', pending_payout: '0.30', total_paid: '0.00' };
    const first = recordPartnerPayout(cents, { ...input, amount: '0.10', reference: 'C1' });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = recordPartnerPayout(first.partner, { ...input, amount: '0.20', reference: 'C2' });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.partner.pending_payout).toBe('0.00');
    expect(second.partner.total_paid).toBe('0.30');
  });

  it('refuses to settle a legacy balance whose denomination was never recorded', () => {
    const result = recordPartnerPayout(
      { id: 'legacy', pending_payout: '500.00' },
      { ...input, amount: '500.00' },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('currency');
  });
});

describe('money helpers', () => {
  it('formats the recorded denomination and never invents one', () => {
    expect(formatReferralMoney('12500.00', 'usd')).toBe('USD 12,500');
    expect(formatReferralMoney('12500.00', null)).toBe('Currency not recorded');
  });
});
