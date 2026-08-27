import { Prisma } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  deriveInvoiceBalance,
  withRecomputedBalance,
  withRecomputedBalances,
} from './invoice-balance.helper';

// R77: money-correctness. The stored `invoices.balance` is a create-time
// DEFAULT (total_amount - amount_paid) that payment paths never decrement, so
// reading it overstates what is owed. These helpers overwrite `balance` with
// the maintained outstanding (total_amount - amount_paid, Decimal, clamp >= 0).
describe('invoice-balance.helper', () => {
  it('declares invoices.balance as writer-maintained, never GENERATED', () => {
    const schema = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const invoices = schema.match(/model invoices \{[\s\S]*?\n\}/)?.[0] ?? '';
    const balance = invoices
      .split('\n')
      .find((line) => /^\s*balance\s/.test(line));
    expect(balance).toContain('@db.Decimal(15, 2)');
    expect(balance).not.toContain('dbgenerated');
  });

  describe('deriveInvoiceBalance', () => {
    it('subtracts Decimal strings exactly for application writes', () => {
      expect(deriveInvoiceBalance('1000.30', '250.10').toString()).toBe(
        '750.2',
      );
    });
  });

  describe('withRecomputedBalance', () => {
    it('unpaid invoice reports its full total as balance', () => {
      const out = withRecomputedBalance({ total_amount: 1000, amount_paid: 0 });
      expect(out.balance).toBe('1000.00');
    });

    it('amount_paid > 0 reduces the balance below the total', () => {
      const out = withRecomputedBalance({
        total_amount: 1000,
        amount_paid: 400,
      });
      expect(out.balance).toBe('600.00');
    });

    it('fully-paid invoice reports a zero balance (the overstated bug)', () => {
      const out = withRecomputedBalance({
        total_amount: 500,
        amount_paid: 500,
        // a stale stored balance must be IGNORED in favour of the recompute.
        balance: 500,
      } as { total_amount: number; amount_paid: number; balance: number }); // justified: test fixture cast
      expect(out.balance).toBe('0.00');
    });

    it('overpayment clamps to 0, never negative', () => {
      const out = withRecomputedBalance({
        total_amount: 200,
        amount_paid: 250,
      });
      expect(out.balance).toBe('0.00');
    });

    it('null amount_paid is treated as 0 paid', () => {
      const out = withRecomputedBalance({
        total_amount: 300,
        amount_paid: null,
      });
      expect(out.balance).toBe('300.00');
    });

    it('does Decimal math without JS float drift', () => {
      const out = withRecomputedBalance({
        total_amount: new Prisma.Decimal('0.30'),
        amount_paid: new Prisma.Decimal('0.10'),
      });
      // 0.30 - 0.10 = 0.2 exactly (0.3 - 0.1 in JS float is 0.19999999999999998)
      expect(out.balance).toBe('0.20');
    });

    it('preserves the other invoice fields', () => {
      const out = withRecomputedBalance({
        id: 'inv-1',
        total_amount: 100,
        amount_paid: 25,
      } as { id: string; total_amount: number; amount_paid: number }); // justified: test fixture cast
      expect(out).toMatchObject({ id: 'inv-1', balance: '75.00' });
    });
  });

  describe('withRecomputedBalances', () => {
    it('maps the recompute over a list', () => {
      const out = withRecomputedBalances([
        { total_amount: 100, amount_paid: 0 },
        { total_amount: 100, amount_paid: 100 },
      ]);
      expect(out.map((r) => r.balance)).toEqual(['100.00', '0.00']);
    });

    it('returns an empty array for an empty list', () => {
      expect(withRecomputedBalances([])).toEqual([]);
    });
  });
});
