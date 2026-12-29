import {
  fixture,
  scope,
  price,
  count,
  verified,
} from './billing-period.spec-helper';
import { BillingPeriodStore } from './billing-period.store';

describe('paid school period/invoice/renewal', () => {
  it('freezes current enrolment and prices, charges additions/new versions only next period', async () => {
    const f = fixture();
    const first = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    f.counts.count.mockImplementation(async (_s, cutoff) =>
      count({ count: 90, cutoff }),
    );
    f.prices.at.mockResolvedValue(
      price({
        version: 'prices-v2',
        rateMinor: '300',
        effectiveAt: '2026-02-01T00:00:00.000Z',
      }),
    );
    const replay = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    expect(replay).toEqual(first);
    expect(f.counts.count).toHaveBeenCalledTimes(1);
    expect(f.lifecycle.renew).toHaveBeenCalledTimes(1);
    f.setNow(first.snapshot.endsAt);
    await f.service.tick(scope.tenantId, scope.schoolId);
    expect(f.periods).toHaveLength(2);
    expect(f.periods[0].snapshot).toEqual(first.snapshot);
    expect(f.periods[1].snapshot).toMatchObject({
      amountMinor: '27000',
      price: { version: 'prices-v2' },
      learners: { count: 90, cutoff: first.snapshot.endsAt },
    });
    expect(f.events.filter((e) => e.kind === 'opened')).toHaveLength(2);
    expect(f.prices.at).toHaveBeenLastCalledWith('US', first.snapshot.endsAt);
    await f.service.tick(scope.tenantId, scope.schoolId);
    expect(f.periods).toHaveLength(2);
  });
  it('refuses Kenya without a published calendar, freezes published boundaries without guessing', async () => {
    const f = fixture();
    f.scopes.resolve.mockResolvedValue({ ...scope, country: 'KE' });
    f.prices.at.mockResolvedValue(
      price({
        country: 'KE',
        region: 'kenya',
        cadence: 'term',
        currency: 'KES',
        rateMinor: '10000',
        minimumMinor: '750000',
      }),
    );
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_TERM_CALENDAR_UNPUBLISHED');
    expect(f.periods).toHaveLength(0);
    expect(f.lifecycle.renew).not.toHaveBeenCalled();
    f.setCalendar({
      ends_at: new Date('2026-04-01T00:00:00.000Z'),
      version: 'calendar-v1',
    });
    const period = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    expect(period.snapshot).toMatchObject({
      endsAt: '2026-04-01T00:00:00.000Z',
      calendarVersion: 'calendar-v1',
      amountMinor: '750000',
    });
    expect(
      f.queries.find((q) => q.text.includes('SELECT ends_at'))?.values,
    ).toEqual([
      scope.tenantId,
      'KE',
      scope.firstStartsAt,
      new Date(scope.firstStartsAt),
    ]);
  });
  it('gives fourteen days full access, read-only/export at the boundary, verified payment restores once', async () => {
    const f = fixture();
    const p = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    f.setNow('2026-01-14T23:59:59.999Z');
    await f.service.refreshStanding(scope.tenantId, scope.schoolId);
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-01-15T00:00:00.000Z',
      exportAllowed: true,
    });
    const stale = f.current!;
    f.setNow('2026-01-15T00:00:00.000Z');
    await f.service.refreshStanding(scope.tenantId, scope.schoolId);
    expect(f.current?.standing).toBe('read_only');
    expect(f.events.filter((e) => e.kind === 'reminder_due')).toHaveLength(1);
    expect(
      f.events.find((e) => e.kind === 'reminder_due')?.payload,
    ).toMatchObject({ channel: 'in_app', email: 'disabled' });
    expect(f.events.filter((e) => e.kind === 'read_only')).toHaveLength(1);
    f.payments.verify.mockResolvedValue(verified(p, f.link));
    f.lifecycle.reconcile.mockRejectedValueOnce(
      new Error('provider uncertain'),
    );
    await expect(
      f.service.verifiedPayment(
        scope.tenantId,
        scope.schoolId,
        p.id,
        'payment-1',
      ),
    ).rejects.toThrow('provider uncertain');
    expect(f.events.filter((e) => e.kind === 'paid')).toHaveLength(0);
    await f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      p.id,
      'payment-1',
    );
    await f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      p.id,
      'payment-1',
    );
    expect(f.events.filter((e) => e.kind === 'paid')).toHaveLength(1);
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-02-15T00:00:00.000Z', // the paid end plus 14 days
    });
    await f.standing.apply(stale);
    expect(f.current?.standing).toBe('full');
    expect(f.periods).toHaveLength(1);
    expect(f.lifecycle.reconcile).toHaveBeenLastCalledWith(
      p,
      f.link,
      verified(p, f.link),
    );
  });
  it('recovers lost renewal and standing responses without repricing or duplicate invoices', async () => {
    const f = fixture();
    f.lifecycle.renew.mockRejectedValueOnce(new Error('lost renewal response'));
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('lost renewal response');
    expect(f.periods).toHaveLength(1);
    f.setNow('2026-02-01T00:00:00.000Z');
    await expect(
      f.service.open(
        scope.tenantId,
        scope.schoolId,
        '2026-02-01T00:00:00.000Z',
      ),
    ).rejects.toThrow('BILLING_PREVIOUS_RENEWAL_PENDING');
    const p = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    expect(f.counts.count).toHaveBeenCalledTimes(1);
    f.payments.verify.mockResolvedValue(verified(p, f.link));
    f.standing.apply.mockRejectedValueOnce(new Error('standing unavailable'));
    await expect(
      f.service.verifiedPayment(
        scope.tenantId,
        scope.schoolId,
        p.id,
        'payment-1',
      ),
    ).rejects.toThrow('standing unavailable');
    expect(f.events.filter((e) => e.kind === 'paid')).toHaveLength(1);
    await f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      p.id,
      'payment-1',
    );
    expect(f.events.filter((e) => e.kind === 'paid')).toHaveLength(1);
    expect(f.current?.standing).toBe('full'); // the next renewal is only now missed
    f.setNow('2026-02-15T00:00:00.000Z');
    await f.service.refreshStanding(scope.tenantId, scope.schoolId);
    expect(f.current?.standing).toBe('read_only'); // ended paid period cannot grant indefinite access
  });
  it('refuses cross-tenant/sibling scope, missing data, non-next/future periods and legal numbering', async () => {
    const f = fixture();
    f.scopes.resolve.mockResolvedValueOnce({ ...scope, tenantId: 'other' });
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_SCOPE_MISMATCH');
    f.setSubscriptionExists(false);
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_SUBSCRIPTION_NOT_FOUND');
    f.setSubscriptionExists(true);
    f.setSchoolExists(false);
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_SCHOOL_NOT_FOUND');
    f.setSchoolExists(true);
    f.setBoundSubscription('another-subscription');
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_SCHOOL_SUBSCRIPTION_CONFLICT');
    f.setBoundSubscription(scope.subscriptionId);
    await expect(
      f.service.open(
        scope.tenantId,
        scope.schoolId,
        '2026-02-01T00:00:00.000Z',
      ),
    ).rejects.toThrow('BILLING_PERIOD_NOT_NEXT');
    f.setNow('2025-12-31T00:00:00.000Z');
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_PERIOD_NOT_DUE');
    f.setNow(scope.firstStartsAt);
    f.prices.at.mockResolvedValueOnce(price({ country: 'GH' }));
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_COUNTRY_MISMATCH');
    jest.spyOn(f.numbers, 'reserve').mockResolvedValueOnce({
      number: 'legal-unapproved',
      practiceOnly: false,
    });
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    ).rejects.toThrow('BILLING_LEGAL_SERIES_UNAPPROVED');
    expect(f.periods).toHaveLength(0);
    await expect(
      f.service.verifiedPayment(
        scope.tenantId,
        scope.schoolId,
        'not-found',
        'payment-1',
      ),
    ).rejects.toThrow('BILLING_PERIOD_NOT_FOUND');
    const p = await f.service.open(
      scope.tenantId,
      scope.schoolId,
      scope.firstStartsAt,
    );
    await expect(
      f.service.verifiedPayment(
        scope.tenantId,
        scope.schoolId,
        p.id,
        'redirect',
      ),
    ).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    expect(f.lifecycle.reconcile).not.toHaveBeenCalled();
    const store = new BillingPeriodStore(f.sql, scope);
    f.setStatementFailure('SELECT ends_at');
    await expect(
      store.calendar(scope.firstStartsAt, new Date(scope.firstStartsAt)),
    ).rejects.toThrow('database unavailable');
  });
  it('empty standing fails closed; initial scheduler opens first period only when due', async () => {
    const f = fixture();
    await f.service.refreshStanding(scope.tenantId, scope.schoolId);
    expect(f.current?.standing).toBe('read_only');
    await f.service.tick(scope.tenantId, scope.schoolId);
    expect(f.periods).toHaveLength(1);
    expect(f.current?.standing).toBe('full');
    const selects = f.queries.filter((q) =>
      q.text.includes('SELECT id, snapshot'),
    );
    expect(
      selects.every(
        (q) =>
          q.values[0] === scope.tenantId &&
          q.values[1] === scope.schoolId &&
          q.values[2] === scope.subscriptionId,
      ),
    ).toBe(true);
  });
});
