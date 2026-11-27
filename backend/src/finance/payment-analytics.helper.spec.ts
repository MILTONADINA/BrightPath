import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import {
  computePaymentAnalytics,
  dateWindow,
} from './payment-analytics.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';

/**
 * The Analytics dashboard has always rendered a date-range picker above this
 * panel and passed the chosen range down. The hook forwarded two arguments to a
 * zero-argument fetcher and the endpoint accepted no query at all, so the
 * numbers never moved: the operator read a quarter and was shown all time.
 *
 * These pin the window end to end — that it is applied, to the right columns,
 * as UTC calendar days (both columns are `@db.Date`), and inclusively.
 */
describe('payment analytics reporting window', () => {
  describe('dateWindow', () => {
    it('is undefined when the caller asked for no window', () => {
      expect(dateWindow(undefined)).toBeUndefined();
      expect(dateWindow({})).toBeUndefined();
    });

    it('builds UTC-midnight bounds, inclusive at both ends', () => {
      expect(dateWindow({ from: '2026-03-01', to: '2026-03-31' })).toEqual({
        gte: new Date('2026-03-01T00:00:00.000Z'),
        lte: new Date('2026-03-31T00:00:00.000Z'),
      });
    });

    it('accepts an open-ended window', () => {
      expect(dateWindow({ from: '2026-03-01' })).toEqual({
        gte: new Date('2026-03-01T00:00:00.000Z'),
      });
      expect(dateWindow({ to: '2026-03-31' })).toEqual({
        lte: new Date('2026-03-31T00:00:00.000Z'),
      });
    });

    it('does not shift the day with the runner timezone', () => {
      // A local-time parse here would move a UTC+3 report a day earlier.
      const w = dateWindow({ from: '2026-03-01' });
      expect(w?.gte?.toISOString()).toBe('2026-03-01T00:00:00.000Z');
    });

    it('fails closed for impossible or reversed direct-service ranges', () => {
      expect(() => dateWindow({ from: '2026-02-30' })).toThrow(
        /valid YYYY-MM-DD/,
      );
      expect(() =>
        dateWindow({ from: '2026-03-31', to: '2026-03-01' }),
      ).toThrow(/before or equal/);
    });
  });

  describe('PaymentAnalyticsQueryDto', () => {
    const build = (v: Record<string, unknown>) =>
      plainToInstance(PaymentAnalyticsQueryDto, v);

    it('accepts calendar days and an absent window', async () => {
      expect(
        await validate(build({ from: '2026-03-01', to: '2026-03-31' })),
      ).toHaveLength(0);
      expect(await validate(build({}))).toHaveLength(0);
    });

    it.each(['2026-3-1', '01/03/2026', '2026-03-01T00:00:00Z', 'yesterday'])(
      'rejects %s — an instant or a loose format would silently shift a day',
      async (value) => {
        expect(await validate(build({ from: value }))).not.toHaveLength(0);
      },
    );
  });

  describe('computePaymentAnalytics', () => {
    const scope = { tenantId: 'tenant-1', currency: 'KES' };

    const prismaWith = () => {
      const aggregate = jest
        .fn()
        .mockResolvedValue({ _sum: { total_amount: 0, amount_paid: 0 } });
      const $queryRaw = jest.fn().mockImplementation((query) => {
        const sql = (query as { strings: string[] }).strings.join('?');
        if (sql.includes('poisoned_invoice_relation')) {
          return Promise.resolve([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]);
        }
        if (sql.includes(' AS days')) return Promise.resolve([{ days: 0 }]);
        return Promise.resolve([]);
      });
      const prisma = {
        invoices: { aggregate },
        $queryRaw,
      } as unknown as PrismaService;
      (prisma as any).$transaction = jest.fn(
        (operation: (tx: unknown) => unknown) => operation(prisma),
      );
      return {
        prisma,
        aggregate,
        $queryRaw,
      };
    };

    it('applies no date predicate when no window was asked for', async () => {
      const { prisma, aggregate } = prismaWith();
      await computePaymentAnalytics(prisma, scope);
      expect(aggregate.mock.calls.length).toBeGreaterThan(0);
      for (const call of aggregate.mock.calls) {
        expect(call[0].where).not.toHaveProperty('issue_date');
      }
    });

    it('REGRESSION: narrows every invoice aggregate by issue_date', async () => {
      const { prisma, aggregate } = prismaWith();
      await computePaymentAnalytics(prisma, scope, {
        from: '2026-03-01',
        to: '2026-03-31',
      });
      expect(aggregate).toHaveBeenCalledTimes(2);
      for (const call of aggregate.mock.calls) {
        expect(call[0].where.issue_date).toEqual({
          gte: new Date('2026-03-01T00:00:00.000Z'),
          lte: new Date('2026-03-31T00:00:00.000Z'),
        });
      }
    });

    it('REGRESSION: narrows settlement timing to the same invoice-issue cohort', async () => {
      const { prisma, $queryRaw } = prismaWith();
      await computePaymentAnalytics(prisma, scope, {
        from: '2026-03-01',
        to: '2026-03-31',
      });
      const timing = $queryRaw.mock.calls
        .map((call) => call[0])
        .find((query) => query.strings.join('?').includes(' AS days'));
      const text = timing.strings.join('?');
      expect(text).toContain("metadata->'invoice_allocations'");
      expect(text).toContain('payment_allocation.remaining_amount');
      expect(text).toContain('i.issue_date >=');
      expect(text).toContain('i.issue_date <=');
      expect(timing.values).toContainEqual(
        new Date('2026-03-01T00:00:00.000Z'),
      );
    });

    it('passes the window to the payment-method rollup too', async () => {
      const { prisma, $queryRaw } = prismaWith();
      await computePaymentAnalytics(prisma, scope, { from: '2026-03-01' });
      const rollup = $queryRaw.mock.calls.at(-1)![0];
      const text = rollup.strings.join('?');
      expect(text).toContain('JOIN invoices i');
      expect(text).toContain("metadata->'invoice_allocations'");
      expect(text).toContain('i.issue_date >=');
      expect(text).not.toContain('p.payment_date >=');
    });

    it('scopes split-allocation methods and timing by invoice school only', async () => {
      const { prisma, $queryRaw } = prismaWith();
      await computePaymentAnalytics(prisma, scope, undefined, {
        tenantWide: false,
        organizationIds: ['00000000-0000-0000-0000-000000000002'],
      });
      const emittedQueries = $queryRaw.mock.calls.filter((call) => {
        const text = call[0].strings.join('?');
        return (
          text.includes('FROM payments p') &&
          !text.includes('poisoned_payment_relation')
        );
      });
      expect(emittedQueries).toHaveLength(2);
      for (const call of emittedQueries) {
        const text = call[0].strings.join('?');
        expect(text).toContain('i.organization_id');
        expect(text).not.toMatch(/AND p\.organization_id IN/);
      }
    });

    it('derives collected total and breakdown from the exact same method query', async () => {
      const aggregate = jest.fn().mockResolvedValue({
        _sum: { total_amount: '0.30', amount_paid: '0.20' },
      });
      const methods = [
        { method: 'cash', amount: '0.10', count: 1 },
        { method: 'card', amount: '0.20', count: 1 },
      ];
      const $queryRaw = jest.fn().mockImplementation((query) => {
        const sql = query.strings.join('?');
        if (sql.includes('poisoned_invoice_relation')) {
          return Promise.resolve([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]);
        }
        return Promise.resolve(
          sql.includes(' AS days') ? [{ days: '1.25' }] : methods,
        );
      });
      const prisma = {
        invoices: { aggregate },
        $queryRaw,
      } as unknown as PrismaService;
      (prisma as any).$transaction = jest.fn(
        (operation: (tx: unknown) => unknown) => operation(prisma),
      );
      const result = await computePaymentAnalytics(prisma, scope, {
        from: '2026-03-01',
        to: '2026-03-31',
      });

      expect(result.total_collected).toBe('0.30');
      expect(result.total_pending).toBe('0.10');
      expect(result.payment_method_breakdown).toEqual([
        { method: 'cash', amount: '0.10', count: 1 },
        { method: 'card', amount: '0.20', count: 1 },
      ]);
      expect(aggregate).toHaveBeenCalledTimes(2);
    });

    it('subtracts decimal invoice totals exactly instead of leaking a binary-float remainder', async () => {
      const aggregate = jest
        .fn()
        .mockResolvedValueOnce({
          _sum: { total_amount: '1.28', amount_paid: '1.16' },
        })
        .mockResolvedValueOnce({
          _sum: { total_amount: '0.00', amount_paid: '0.00' },
        });
      const $queryRaw = jest.fn().mockImplementation((query) => {
        const sql = query.strings.join('?');
        if (sql.includes('poisoned_invoice_relation')) {
          return Promise.resolve([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]);
        }
        return Promise.resolve(
          sql.includes(' AS days')
            ? [{ days: '0' }]
            : [{ method: 'cash', amount: '1.16', count: 1 }],
        );
      });
      const prisma = {
        invoices: { aggregate },
        $queryRaw,
      } as unknown as PrismaService;
      (prisma as any).$transaction = jest.fn(
        (operation: (tx: unknown) => unknown) => operation(prisma),
      );

      const result = await computePaymentAnalytics(prisma, scope);

      expect(result.total_pending).toBe('0.12');
      expect(result.total_overdue).toBe('0.00');
    });
  });
});
