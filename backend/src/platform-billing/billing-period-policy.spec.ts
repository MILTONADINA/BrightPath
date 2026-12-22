import {
  amountMinor,
  assertPayment,
  decimalAmount,
  instant,
  nextMonth,
} from './billing-period-policy.helper';
import { BillingRefusal } from './billing-period.types';
import {
  count,
  fixture,
  price,
  scope,
  verified,
} from './billing-period.spec-helper';
import {
  PracticeInvoiceNumbers,
  UnconfiguredBillingDependencies,
  assertPracticeRuntime,
} from './billing-period.ports';
import { BillingPeriodService } from './billing-period.service';

describe('practice period pricing policy', () => {
  it.each([
    ['KE', 'term', 'KES', '10000', '750000', 74, '750000'],
    ['KE', 'term', 'KES', '10000', '750000', 75, '750000'],
    ['KE', 'term', 'KES', '10000', '750000', 76, '760000'],
    ['GH', 'term', 'USD', '80', '6000', 74, '6000'],
    ['GH', 'term', 'USD', '80', '6000', 75, '6000'],
    ['GH', 'term', 'USD', '80', '6000', 76, '6080'],
    ['US', 'month', 'USD', '200', '10000', 49, '10000'],
    ['US', 'month', 'USD', '200', '10000', 50, '10000'],
    ['US', 'month', 'USD', '200', '10000', 51, '10200'],
  ] as const)(
    'counts each %s region at the minimum boundary (%s %s %s %s %s)',
    (
      country,
      cadence,
      currency,
      rateMinor,
      minimumMinor,
      learners,
      expected,
    ) => {
      expect(
        amountMinor(
          price({ country, cadence, currency, rateMinor, minimumMinor }),
          count({ count: learners }),
          scope.firstStartsAt,
        ),
      ).toBe(expected);
    },
  );
  it('refuses unverifiable counts and overflowing/invalid money instead of rounding', () => {
    for (const learners of [
      count({ count: -1 }),
      count({ count: 1.5 }),
      count({ cutoff: 'wrong' }),
      count({ sourceVersion: '' }),
      count({ evidenceRef: '' }),
    ]) {
      expect(() => amountMinor(price(), learners, scope.firstStartsAt)).toThrow(
        'BILLING_COUNT_UNVERIFIABLE',
      );
    }
    for (const p of [
      price({ version: '' }),
      price({ regionVersion: '' }),
      price({ region: '' }),
      price({ country: '' }),
      price({ currency: 'EUR' }),
      price({ rateMinor: '0.2' }),
      price({ minimumMinor: '-1' }),
      price({ effectiveAt: '2026-02-01T00:00:00.000Z' }),
    ]) {
      expect(() => amountMinor(p, count(), scope.firstStartsAt)).toThrow(
        'BILLING_PRICE_UNVERIFIABLE',
      );
    }
    expect(() =>
      amountMinor(
        price({ rateMinor: '0', minimumMinor: '0' }),
        count(),
        scope.firstStartsAt,
      ),
    ).toThrow('BILLING_AMOUNT_OUT_OF_RANGE');
    expect(() =>
      amountMinor(
        price(),
        count({ count: Number.MAX_SAFE_INTEGER }),
        scope.firstStartsAt,
      ),
    ).toThrow('BILLING_AMOUNT_OUT_OF_RANGE');
    expect(amountMinor(price(), count({ count: 0 }), scope.firstStartsAt)).toBe(
      '10000',
    );
  });
  it('keeps UTC month ends, leap dates and exact integer conversion', () => {
    expect(nextMonth('2027-01-31T11:12:13.000Z')).toBe(
      '2027-02-28T11:12:13.000Z',
    );
    expect(nextMonth('2028-01-31T00:00:00.000Z')).toBe(
      '2028-02-29T00:00:00.000Z',
    );
    expect(decimalAmount('6080', 'USD')).toBe('60.80');
    expect(decimalAmount('1', 'KES')).toBe('0.01');
    expect(() => instant('invalid')).toThrow('BILLING_INVALID_INSTANT');
    expect(() => instant('2026-01-01')).toThrow('BILLING_INVALID_INSTANT');
    expect(new BillingRefusal('test-refusal').code).toBe('test-refusal');
  });
  it('refuses non-practice runtime and every unbound dependency', async () => {
    expect(() => assertPracticeRuntime('release')).toThrow(
      'BILLING_PRACTICE_ONLY',
    );
    assertPracticeRuntime('practice');
    const missing = new UnconfiguredBillingDependencies();
    await expect(missing.resolve()).rejects.toThrow(
      'BILLING_SCOPE_UNCONFIGURED',
    );
    await expect(missing.count()).rejects.toThrow(
      'BILLING_ENROLMENT_UNCONFIGURED',
    );
    await expect(missing.at()).rejects.toThrow('BILLING_PRICES_UNCONFIGURED');
    await expect(missing.apply()).rejects.toThrow(
      'BILLING_STANDING_UNCONFIGURED',
    );
    expect(await missing.verify()).toBeNull();
    expect(await new PracticeInvoiceNumbers().reserve('period-1')).toEqual({
      number: 'PRACTICE-ONLY-period-1',
      practiceOnly: true,
    });
  });
  it('cannot be constructed in a release runtime', () => {
    const f = fixture();
    const build = (runtime: string) =>
      new BillingPeriodService(
        runtime,
        f.db,
        f.scopes,
        f.counts,
        f.prices,
        f.numbers,
        f.lifecycle,
        f.payments,
        f.standing,
      );
    expect(() => build('release')).toThrow('BILLING_PRACTICE_ONLY');
    expect(() => build('practice')).not.toThrow();
  });
  it('matches provider evidence to every frozen dimension before reconciliation', async () => {
    const f = fixture();
    const period = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    const payment = verified(period, f.link);
    assertPayment(period, f.link, payment);
    expect(() => assertPayment(period, f.link, null)).toThrow(
      'BILLING_PAYMENT_UNVERIFIED',
    );
    for (const field of [
      'tenantId',
      'schoolId',
      'subscriptionId',
      'periodId',
      'effectId',
      'amountMinor',
      'currency',
      'evidenceRef',
      'providerRef',
    ]) {
      expect(() =>
        assertPayment(period, f.link, { ...payment, [field]: '' }),
      ).toThrow('BILLING_PAYMENT_UNVERIFIED');
    }
  });
});
