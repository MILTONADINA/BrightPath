// Feature 93, "Billing periods: provisional money rules" (PBR-1, PBR-2, PBR-5).
import {
  count,
  fixture,
  price,
  scope,
  verified,
  verifiedQuote,
} from './billing-period.spec-helper';

const TERM_START = '2026-01-05T00:00:00.000Z';
const TERM_END = '2026-04-06T00:00:00.000Z'; // 91 days
const NEXT_END = '2026-07-06T00:00:00.000Z';
const MID_TERM = '2026-02-16T00:00:00.000Z'; // 49 days before the term end

const kenyaPrice = (over: Parameters<typeof price>[0] = {}) =>
  price({
    country: 'KE',
    region: 'kenya',
    cadence: 'term',
    currency: 'KES',
    rateMinor: '10000',
    minimumMinor: '750000',
    ...over,
  });

function school(trialEnd: string | null, country = 'US') {
  const f = fixture();
  f.scopes.resolve.mockImplementation(() =>
    Promise.resolve({
      ...scope,
      country,
      ...(trialEnd
        ? { firstStartsAt: trialEnd, trialEndsAt: trialEnd }
        : { firstStartsAt: MID_TERM }),
    }),
  );
  if (country === 'KE')
    f.prices.at.mockImplementation(() => Promise.resolve(kenyaPrice()));
  const roster = (learners: number) =>
    f.counts.count.mockImplementation((_s, cutoff) =>
      Promise.resolve(count({ count: learners, cutoff })),
    );
  const tick = () => f.service.tick(scope.tenantId, scope.schoolId);
  const refresh = () =>
    f.service.refreshStanding(scope.tenantId, scope.schoolId);
  const prepare = () =>
    f.service.openForTrialPayment(scope.tenantId, scope.schoolId);
  const pay = (periodId: string) =>
    f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      periodId,
      'payment-1',
    );
  const paid = () => f.events.filter((e) => e.kind === 'paid');
  return { f, roster, tick, refresh, prepare, pay, paid };
}

describe('PBR-1: a term-billed trial that ends inside a term', () => {
  function kenya(trialEnd = MID_TERM) {
    const s = school(trialEnd, 'KE');
    s.roster(100);
    s.f.publishTerm(TERM_START, TERM_END);
    s.f.setNow(trialEnd);
    return s;
  }

  it('bills the rest of the term pro rata by days, to the nearest minor unit', async () => {
    const { f, tick } = kenya();
    await tick();
    // 1,000,000 for the whole term; 1,000,000 * 49 / 91 = 538,461.54
    expect(f.periods[0]?.snapshot).toMatchObject({
      startsAt: MID_TERM,
      endsAt: TERM_END,
      calendarVersion: 'terms-v1',
      amountMinor: '538462',
      proration: {
        termStartsAt: TERM_START,
        billedDays: 49,
        termDays: 91,
        termAmountMinor: '1000000',
      },
    });
  });
  it('counts a part day as a whole day', async () => {
    const { f, tick } = kenya('2026-02-16T12:00:00.000Z');
    await tick();
    expect(f.periods[0]?.snapshot.amountMinor).toBe('538462');
  });
  it('rounds a half minor unit up and pro-rates the minimum', async () => {
    const s = school('2026-02-02T00:00:00.000Z', 'KE');
    s.roster(0);
    s.f.prices.at.mockResolvedValue(kenyaPrice({ minimumMinor: '750002' }));
    s.f.publishTerm('2026-01-30T00:00:00.000Z', '2026-02-03T00:00:00.000Z');
    s.f.setNow('2026-02-02T00:00:00.000Z');
    await s.tick();
    expect(s.f.periods[0]?.snapshot.amountMinor).toBe('187501');
  });
  it('bills the whole term when the trial ends on its start', async () => {
    const { f, tick } = kenya(TERM_START);
    await tick();
    expect(f.periods[0].snapshot.amountMinor).toBe('1000000');
    expect(f.periods[0].snapshot).not.toHaveProperty('proration');
  });
  it('bills the whole next term after the part term', async () => {
    const { f, tick } = kenya();
    await tick();
    f.setNow(TERM_END);
    f.setCalendar({ ends_at: new Date(NEXT_END), version: 'terms-v1' });
    await tick();
    expect(f.periods[1]?.snapshot).toMatchObject({
      startsAt: TERM_END,
      endsAt: NEXT_END,
      amountMinor: '1000000',
    });
    expect(f.periods[1].snapshot).not.toHaveProperty('proration');
  });
  it('quotes the same pro-rata amount to a school paying early', async () => {
    const { f, prepare } = kenya();
    f.setNow('2026-02-01T00:00:00.000Z');
    const quote = await prepare();
    expect(quote.snapshot.amountMinor).toBe('538462');
  });
  it('refuses a trial end in no published term, and a mid-term start with no trial', async () => {
    const inside = kenya();
    await inside.tick();
    expect(inside.f.periods).toHaveLength(1);
    const gap = school('2026-04-07T00:00:00.000Z', 'KE');
    gap.f.publishTerm(TERM_START, TERM_END);
    gap.f.setNow('2026-04-07T00:00:00.000Z');
    await expect(gap.tick()).rejects.toThrow(
      'BILLING_TERM_CALENDAR_UNPUBLISHED',
    );
    const noTrial = school(null, 'KE');
    noTrial.f.publishTerm(TERM_START, TERM_END);
    noTrial.f.setNow(MID_TERM);
    await expect(noTrial.tick()).rejects.toThrow(
      'BILLING_TERM_CALENDAR_UNPUBLISHED',
    );
    expect([...gap.f.periods, ...noTrial.f.periods]).toHaveLength(0);
  });
});

const TRIAL_END = '2026-01-31T00:00:00.000Z';
const EARLY = '2026-01-10T12:00:00.000Z';
const FIRST_END = '2026-02-28T00:00:00.000Z';

function trial(learners = 1) {
  const s = school(TRIAL_END);
  s.f.prices.at.mockImplementation(() =>
    Promise.resolve(price({ minimumMinor: '100' })),
  );
  s.roster(learners);
  s.f.setNow(EARLY);
  return s;
}

describe('PBR-2: an early payment locks count and price only when paid', () => {
  it('prepares a quote that creates no period, invoice, term or access', async () => {
    const { f, prepare, refresh } = trial();
    const reserve = jest.spyOn(f.numbers, 'reserve');
    const quote = await prepare();
    expect(quote.snapshot).toMatchObject({
      startsAt: TRIAL_END,
      endsAt: FIRST_END,
      amountMinor: '200',
      learners: { count: 1, countedAt: EARLY },
    });
    expect(f.periods).toHaveLength(0);
    expect(f.lifecycle.renew).not.toHaveBeenCalled();
    expect(reserve).not.toHaveBeenCalled();
    await refresh();
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: TRIAL_END,
    });
  });
  it('charges an unpaid school the roster it has when the period opens', async () => {
    const { f, roster, prepare, tick } = trial();
    await prepare();
    roster(2000);
    f.setNow(TRIAL_END);
    await tick();
    expect(f.periods[0].snapshot).toMatchObject({
      amountMinor: '400000',
      learners: { count: 2000 },
    });
  });
  it('gives the same quote until the figures change', async () => {
    const { f, roster, prepare } = trial();
    const first = await prepare();
    f.setNow('2026-01-11T00:00:00.000Z');
    expect(await prepare()).toEqual(first);
    roster(3);
    const second = await prepare();
    expect(second.id).not.toBe(first.id);
    expect(second.snapshot.amountMinor).toBe('600');
    expect(f.quotes).toHaveLength(2);
  });
  it('locks the quoted count and price once paid, replay-safe', async () => {
    const { f, roster, prepare, pay, paid, tick } = trial();
    const quote = await prepare();
    roster(2000);
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await pay(quote.id);
    await pay(quote.id);
    f.setNow(TRIAL_END);
    await tick();
    expect(f.periods).toHaveLength(1);
    expect(f.periods[0]).toMatchObject({
      id: quote.id,
      snapshot: { amountMinor: '200', learners: { count: 1 } },
    });
    expect(paid()).toHaveLength(1);
    expect(await prepare()).toEqual(f.periods[0]);
  });
  it('freezes nothing when canonical renewal refuses, and keeps the charge', async () => {
    const { f, prepare, pay, paid } = trial();
    const quote = await prepare();
    f.setSubscription({ cancel_at_period_end: true });
    f.payments.verify.mockResolvedValueOnce(verifiedQuote(quote));
    await expect(pay(quote.id)).rejects.toThrow(
      'BILLING_RENEWAL_STATE_NOT_RENEWABLE',
    );
    expect(f.periods).toHaveLength(0);
    expect(paid()).toHaveLength(0);
    expect(f.quoteCharges).toEqual([
      { quote_id: quote.id, provider_ref: 'provider-1' },
    ]);
  });
  it('makes a new quote for a new price version at the same amount', async () => {
    const { f, prepare } = trial();
    const first = await prepare();
    f.prices.at.mockImplementation(() =>
      Promise.resolve(price({ version: 'prices-v2', minimumMinor: '100' })),
    );
    const second = await prepare();
    expect(second.id).not.toBe(first.id);
    expect(second.snapshot.amountMinor).toBe(first.snapshot.amountMinor);
  });
  it('quotes nothing once a period that does not start at the trial end exists', async () => {
    const { f, prepare, tick } = trial();
    f.setNow(TRIAL_END);
    await tick();
    f.scopes.resolve.mockResolvedValue({
      ...scope,
      firstStartsAt: FIRST_END,
      trialEndsAt: FIRST_END,
    });
    await expect(prepare()).rejects.toThrow('BILLING_PERIOD_NOT_NEXT');
    expect(f.quotes).toHaveLength(0);
  });
  it('records a verified charge before the renewal, so a failure drops nothing', async () => {
    const { f, prepare, pay, paid } = trial();
    const quote = await prepare();
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    f.lifecycle.renew.mockRejectedValueOnce(new Error('lost renewal response'));
    await expect(pay(quote.id)).rejects.toThrow('lost renewal response');
    expect(f.quoteCharges).toEqual([
      { quote_id: quote.id, provider_ref: 'provider-1' },
    ]);
    expect(paid()).toHaveLength(0);
    await pay(quote.id);
    expect(paid()).toHaveLength(1);
    expect(f.periods).toHaveLength(1);
  });
  it('keeps a charge that no longer matches the open period as excess', async () => {
    const { f, roster, prepare, pay, paid, tick } = trial();
    const quote = await prepare();
    roster(2000);
    f.setNow(TRIAL_END);
    await tick();
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await expect(pay(quote.id)).rejects.toThrow('BILLING_EXCESS_CHARGE');
    expect(f.excess).toEqual([
      { period_id: f.periods[0].id, provider_ref: 'provider-1' },
    ]);
    expect(paid()).toHaveLength(0);
  });
  it('pays the open period with a quoted charge of the same amount', async () => {
    const { f, prepare, pay, paid, tick } = trial();
    const quote = await prepare();
    f.setNow(TRIAL_END);
    await tick();
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await pay(quote.id);
    expect(paid().map((e) => e.period_id)).toEqual([f.periods[0].id]);
    expect(f.current?.standing).toBe('full');
  });
  it('honours a quoted charge verified late while no period is open', async () => {
    const { f, roster, prepare, pay, paid } = trial();
    const quote = await prepare();
    roster(2000);
    f.setNow('2026-02-01T00:00:00.000Z');
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await pay(quote.id);
    expect(f.periods[0].snapshot.amountMinor).toBe('200');
    expect(paid()).toHaveLength(1);
  });
  it('keeps a received charge from paying a later period', async () => {
    const { f, prepare, pay, tick } = trial();
    const quote = await prepare();
    f.payments.verify.mockResolvedValueOnce(verifiedQuote(quote));
    f.lifecycle.reconcile.mockRejectedValueOnce(new Error('not collected'));
    await expect(pay(quote.id)).rejects.toThrow('not collected');
    f.setNow(FIRST_END);
    await tick();
    f.payments.verify.mockResolvedValueOnce(verified(f.periods[1], f.link));
    await expect(pay(f.periods[1].id)).rejects.toThrow(
      'BILLING_PROVIDER_REF_REUSED',
    );
  });
  it('refuses unverified evidence and one charge on two quotes', async () => {
    const { f, roster, prepare, pay } = trial();
    const first = await prepare();
    for (const over of [
      { amountMinor: '1' },
      { currency: 'KES' },
      { effectId: 'other' },
      { tenantId: 'other' },
      { schoolId: 'other' },
      { providerRef: '' },
    ]) {
      f.payments.verify.mockResolvedValueOnce(verifiedQuote(first, over));
      await expect(pay(first.id)).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    }
    await expect(pay(first.id)).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    expect(f.quoteCharges).toHaveLength(0);
    roster(3);
    const second = await prepare();
    f.payments.verify.mockResolvedValueOnce(verifiedQuote(second));
    await pay(second.id);
    f.payments.verify.mockResolvedValueOnce(verifiedQuote(first));
    await expect(pay(first.id)).rejects.toThrow('BILLING_PROVIDER_REF_REUSED');
  });
});

describe('PBR-5: a lapsed trial school pays the current period', () => {
  const SECOND_END = '2026-03-31T00:00:00.000Z';
  const IN_SECOND = '2026-03-05T00:00:00.000Z';

  /** Trial lapsed unpaid, and a second period opened after the first ran out. */
  async function lapsed() {
    const s = trial(51);
    s.f.setNow(TRIAL_END);
    await s.tick();
    s.f.setNow(FIRST_END);
    await s.tick();
    s.f.setNow(IN_SECOND);
    await s.refresh();
    expect(s.f.periods).toHaveLength(2);
    expect(s.f.current?.standing).toBe('read_only');
    const payPeriod = async (index: number, providerRef: string) => {
      const period = s.f.periods[index];
      s.f.payments.verify.mockResolvedValueOnce({
        ...verified(period, s.f.link),
        providerRef,
      });
      await s.pay(period.id);
    };
    return { ...s, payPeriod };
  }

  it('regains access at once; the older period stays unpaid', async () => {
    const { f, payPeriod, paid } = await lapsed();
    await payPeriod(1, 'provider-2');
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-04-14T00:00:00.000Z',
    });
    expect(paid().map((e) => e.period_id)).toEqual([f.periods[1].id]);
  });
  it('then keeps the ordinary 14 days on the next missed renewal', async () => {
    const { f, payPeriod, tick, refresh } = await lapsed();
    await payPeriod(1, 'provider-2');
    f.setNow(SECOND_END);
    await tick();
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: '2026-04-14T00:00:00.000Z',
    });
    f.setNow('2026-04-14T00:00:00.000Z');
    await refresh();
    expect(f.current?.standing).toBe('read_only');
  });
  it('does not count a payment for a period that has already ended', async () => {
    const { f, payPeriod, tick } = await lapsed();
    f.setNow(SECOND_END);
    await tick();
    await payPeriod(1, 'provider-2');
    expect(f.current?.standing).toBe('read_only');
    await payPeriod(2, 'provider-3');
    expect(f.current?.standing).toBe('full');
  });
  it('gives no exemption to a school that paid its opening period', async () => {
    const { f, tick, pay, paid } = trial(51);
    const payPeriod = async (index: number, providerRef: string) => {
      const period = f.periods[index];
      f.payments.verify.mockResolvedValueOnce({
        ...verified(period, f.link),
        providerRef,
      });
      await pay(period.id);
    };
    f.setNow(TRIAL_END);
    await tick();
    await payPeriod(0, 'provider-1');
    f.setNow(FIRST_END);
    await tick();
    f.setNow(SECOND_END);
    await tick();
    await payPeriod(2, 'provider-3');
    expect(paid().every((e) => !e.payload.endsTrialLapse)).toBe(true);
    expect(f.current?.standing).toBe('read_only');
  });
  it('gives no exemption to a school that had no trial', async () => {
    const { f, tick, pay, paid } = school(null);
    f.setNow(MID_TERM);
    await tick();
    f.setNow('2026-03-16T00:00:00.000Z');
    await tick();
    f.setNow('2026-04-05T00:00:00.000Z');
    f.payments.verify.mockResolvedValueOnce(verified(f.periods[1], f.link));
    await pay(f.periods[1].id);
    expect(paid()).toHaveLength(1);
    expect(paid()[0].payload).not.toHaveProperty('endsTrialLapse');
    expect(f.current?.standing).toBe('read_only');
  });
  it('ends the lapse once: a period skipped afterwards still stops access', async () => {
    const { f, payPeriod, tick, paid } = await lapsed();
    await payPeriod(1, 'provider-2');
    f.setNow(SECOND_END);
    await tick();
    // Period 3 is left unpaid; period 4 opens and is the only one paid.
    f.setNow('2026-04-30T00:00:00.000Z');
    await tick();
    await payPeriod(3, 'provider-4');
    expect(paid().map((e) => e.period_id)).toEqual([
      f.periods[1].id,
      f.periods[3].id,
    ]);
    expect(f.current?.standing).toBe('read_only');
  });
});
