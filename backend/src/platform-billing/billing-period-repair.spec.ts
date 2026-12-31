import {
  fixture,
  price,
  scope,
  verified,
  verifiedQuote,
} from './billing-period.spec-helper';
import { BillingPeriodStore } from './billing-period.store';
import type { BillingPeriod, PriceSnapshot } from './billing-period.types';

const FEB = '2026-02-01T00:00:00.000Z';
const TRIAL_END = '2026-01-31T00:00:00.000Z';

function paidSchool() {
  const f = fixture();
  const open = (start = scope.firstStartsAt) =>
    f.service.open(scope.tenantId, scope.schoolId, start);
  const pay = (period: BillingPeriod, providerRef = 'provider-1') => {
    f.payments.verify.mockResolvedValueOnce({
      ...verified(period, f.link),
      providerRef,
    });
    return f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      period.id,
      providerRef,
    );
  };
  const refresh = () =>
    f.service.refreshStanding(scope.tenantId, scope.schoolId);
  const tick = () => f.service.tick(scope.tenantId, scope.schoolId);
  const kinds = (kind: string) => f.events.filter((e) => e.kind === kind);
  return { f, open, pay, refresh, tick, kinds };
}
function inTrial(country = 'US') {
  const school = paidSchool();
  school.f.scopes.resolve.mockImplementation(() =>
    Promise.resolve({
      ...scope,
      country,
      firstStartsAt: TRIAL_END,
      trialEndsAt: TRIAL_END,
    }),
  );
  return school;
}

describe('R-AC5: a period whose renewal was never linked', () => {
  it('is never dunned, and the scheduler entry retries the link', async () => {
    const { f, open, refresh, tick, kinds } = paidSchool();
    f.lifecycle.renew.mockRejectedValueOnce(new Error('lost renewal response'));
    await expect(open()).rejects.toThrow('lost renewal response');
    f.setNow('2026-01-02T00:00:00.000Z');
    await refresh();
    expect(kinds('reminder_due')).toHaveLength(0);
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-01-15T00:00:00.000Z',
    });
    await tick();
    expect(kinds('renewal_linked')).toHaveLength(1);
    expect(kinds('reminder_due')).toHaveLength(1);
  });
});

describe('R-AC7: access after a paid period', () => {
  it('keeps 14 days when the next period cannot be frozen, none after a cancellation', async () => {
    const { f, open, pay, tick, refresh } = paidSchool();
    await pay(await open());
    f.setNow(FEB);
    f.counts.count.mockRejectedValue(new Error('enrolment unavailable'));
    await expect(tick()).rejects.toThrow('enrolment unavailable');
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-02-15T00:00:00.000Z',
    });
    f.setSubscription({ cancel_at_period_end: true });
    await refresh();
    expect(f.current?.standing).toBe('read_only');
    f.setSubscription({ cancel_at_period_end: false, status: 'cancelled' });
    await refresh();
    expect(f.current?.standing).toBe('read_only');
    f.setSubscription({ status: 'active' });
    f.setNow('2026-02-15T00:00:00.000Z');
    await expect(tick()).rejects.toThrow('enrolment unavailable');
    expect(f.current?.standing).toBe('read_only');
  });
  it('delivers a standing after a trial even when the term calendar is unpublished', async () => {
    const { f, tick } = inTrial('KE');
    f.prices.at.mockResolvedValue(
      price({ country: 'KE', cadence: 'term', currency: 'KES' }),
    );
    f.setNow(TRIAL_END);
    await expect(tick()).rejects.toThrow('BILLING_TERM_CALENDAR_UNPUBLISHED');
    expect(f.current).toMatchObject({
      standing: 'read_only',
      exportAllowed: true,
    });
  });
});

describe('R-AC8: guards', () => {
  // JSON.parse stands in for a port that answers outside its declared type.
  const outsideType = (over: string): PriceSnapshot =>
    Object.assign(price(), JSON.parse(over));
  it.each([
    ['a cadence that is neither term nor month', '{"cadence":"year"}'],
    ['a decided tax status', '{"tax":{"status":"exempt","rate":null}}'],
    ['a tax rate', '{"tax":{"status":"undetermined","rate":0.16}}'],
  ])('refuses a price with %s', async (_name, over) => {
    const { f, open } = paidSchool();
    f.prices.at.mockResolvedValue(outsideType(over));
    await expect(open()).rejects.toThrow('BILLING_PRICE_UNVERIFIABLE');
    expect(f.periods).toHaveLength(0);
  });
  it('reads no renewal facts of a subscription the tenant does not hold', async () => {
    const { f } = paidSchool();
    f.setSubscriptionExists(false);
    await expect(
      new BillingPeriodStore(f.sql, scope).renewalFacts(),
    ).rejects.toThrow('BILLING_SUBSCRIPTION_NOT_FOUND');
  });
  it('refuses an empty invoice number', async () => {
    const { f, open } = paidSchool();
    jest
      .spyOn(f.numbers, 'reserve')
      .mockResolvedValueOnce({ number: '', practiceOnly: true });
    await expect(open()).rejects.toThrow('BILLING_LEGAL_SERIES_UNAPPROVED');
    expect(f.periods).toHaveLength(0);
  });
  it('does not remind for a prepared period that has not started', async () => {
    const { f, refresh, kinds } = inTrial();
    f.setNow('2026-01-10T00:00:00.000Z');
    const quote = await f.service.openForTrialPayment(
      scope.tenantId,
      scope.schoolId,
    );
    // Paid for, but canonical collection has not answered: the period is
    // prepared and unpaid, and has not started.
    f.payments.verify.mockResolvedValueOnce(verifiedQuote(quote));
    f.lifecycle.reconcile.mockRejectedValueOnce(new Error('not collected'));
    await expect(
      f.service.verifiedPayment(
        scope.tenantId,
        scope.schoolId,
        quote.id,
        'payment-1',
      ),
    ).rejects.toThrow('not collected');
    expect(f.periods).toHaveLength(1);
    await refresh();
    expect(kinds('reminder_due')).toHaveLength(0);
  });
  it('row-locks the subscription in the transaction of every event it writes', async () => {
    const { f, open, pay, tick } = paidSchool();
    await pay(await open());
    f.setNow(FEB);
    await tick();
    const writing = f.transactions.filter((statements) =>
      statements.some((s) =>
        s.includes('INSERT INTO public.platform_billing_period_events'),
      ),
    );
    expect(writing.length).toBeGreaterThan(3);
    for (const statements of writing) {
      expect(statements[0]).toContain('FROM public.tenant_subscription');
      expect(statements[0].trimEnd().endsWith('FOR UPDATE')).toBe(true);
    }
  });
});

describe('R-AC10: monthly anchor', () => {
  it('returns to the anchor day after a short month', async () => {
    const { f, open, tick } = paidSchool();
    const anchor = '2026-01-31T00:00:00.000Z';
    f.scopes.resolve.mockImplementation(() =>
      Promise.resolve({ ...scope, firstStartsAt: anchor }),
    );
    f.setNow(anchor);
    const first = await open(anchor);
    expect(first.snapshot.endsAt).toBe('2026-02-28T00:00:00.000Z');
    f.setNow(first.snapshot.endsAt);
    await tick();
    expect(f.periods[1].snapshot.endsAt).toBe('2026-03-31T00:00:00.000Z');
  });
});

describe('R-AC11: one provider reference', () => {
  it('cannot mark a second period paid', async () => {
    const { f, open, pay, kinds } = paidSchool();
    const first = await open();
    await pay(first);
    f.setNow(FEB);
    const second = await open(FEB);
    f.lifecycle.reconcile.mockClear();
    await expect(pay(second)).rejects.toThrow('BILLING_PROVIDER_REF_REUSED');
    expect(f.lifecycle.reconcile).not.toHaveBeenCalled();
    expect(kinds('paid')).toHaveLength(1);
    await expect(pay(first, 'provider-2')).rejects.toThrow(
      'BILLING_EXCESS_CHARGE',
    );
    await expect(pay(second, 'provider-2')).rejects.toThrow(
      'BILLING_PROVIDER_REF_REUSED',
    );
    expect(kinds('paid')).toHaveLength(1);
  });
});
