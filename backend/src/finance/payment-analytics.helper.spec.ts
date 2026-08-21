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
      const $queryRaw = jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ days: 0 }]);
      return {
        prisma: {
          invoices: { aggregate },
          $queryRaw,
        } as unknown as PrismaService,
        aggregate,
        $queryRaw,
      };
    };

    it('applies no date predicate when no window was asked for', async () => {
      const { prisma, aggregate } = prismaWith();
      await computePaymentAnalytics(prisma, scope);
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
      expect(aggregate).toHaveBeenCalledTimes(3);
      for (const call of aggregate.mock.calls) {
        expect(call[0].where.issue_date).toEqual({
          gte: new Date('2026-03-01T00:00:00.000Z'),
          lte: new Date('2026-03-31T00:00:00.000Z'),
        });
      }
    });

    it('REGRESSION: narrows the settlement-timing average by payment_date', async () => {
      const { prisma, $queryRaw } = prismaWith();
      await computePaymentAnalytics(prisma, scope, {
        from: '2026-03-01',
        to: '2026-03-31',
      });
      // call 0 is the method rollup (its own helper), call 1 the timing average
      const timing = $queryRaw.mock.calls[1][0];
      const text = timing.strings.join('?');
      expect(text).toContain('p.payment_date >=');
      expect(text).toContain('p.payment_date <=');
      expect(timing.values).toContainEqual(
        new Date('2026-03-01T00:00:00.000Z'),
      );
    });

    it('passes the window to the payment-method rollup too', async () => {
      const { prisma, $queryRaw } = prismaWith();
      await computePaymentAnalytics(prisma, scope, { from: '2026-03-01' });
      const rollup = $queryRaw.mock.calls[0][0];
      expect(rollup.strings.join('?')).toContain('p.payment_date >=');
    });
  });
});
