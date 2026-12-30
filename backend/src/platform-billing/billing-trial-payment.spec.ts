import { fixture, scope, verifiedQuote } from './billing-period.spec-helper';

const TRIAL_END = '2026-01-31T00:00:00.000Z';
const PAID_AT = '2026-01-10T12:00:00.000Z';
const FIRST_END = '2026-02-28T00:00:00.000Z';
/** The paid end plus the 14 days a missed renewal keeps. */
const FIRST_GRACE_END = '2026-03-14T00:00:00.000Z';

function trialFixture() {
  const f = fixture();
  f.scopes.resolve.mockImplementation(() =>
    Promise.resolve({
      ...scope,
      firstStartsAt: TRIAL_END,
      trialEndsAt: TRIAL_END,
    }),
  );
  f.setNow(PAID_AT);
  const prepare = () =>
    f.service.openForTrialPayment(scope.tenantId, scope.schoolId);
  const pay = (periodId: string) =>
    f.service.verifiedPayment(
      scope.tenantId,
      scope.schoolId,
      periodId,
      'payment-1',
    );
  const refresh = () =>
    f.service.refreshStanding(scope.tenantId, scope.schoolId);
  const tick = () => f.service.tick(scope.tenantId, scope.schoolId);
  const kinds = (kind: string) => f.events.filter((e) => e.kind === kind);
  return { f, prepare, pay, refresh, tick, kinds };
}

describe('early payment during a trial', () => {
  it('opens the first paid period at the trial end, not at the payment time', async () => {
    const { f, prepare, pay } = trialFixture();
    const quote = await prepare();
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await pay(quote.id);
    const [period] = f.periods;
    expect(period.snapshot.startsAt).toBe(TRIAL_END);
    expect(period.snapshot.endsAt).toBe(FIRST_END);
    expect(period.snapshot.learners).toMatchObject({
      cutoff: TRIAL_END,
      countedAt: PAID_AT,
    });
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: FIRST_GRACE_END,
    });
  });
  it('replaying the payment during and after the trial opens no second period', async () => {
    const { f, prepare, pay, tick, kinds } = trialFixture();
    const quote = await prepare();
    f.payments.verify.mockResolvedValue(verifiedQuote(quote));
    await pay(quote.id);
    const [period] = f.periods;
    expect(await prepare()).toEqual(period);
    await pay(period.id);
    f.setNow(TRIAL_END);
    await tick();
    expect(await prepare()).toEqual(period);
    await pay(period.id);
    expect(f.periods).toHaveLength(1);
    expect(kinds('opened')).toHaveLength(1);
    expect(kinds('paid')).toHaveLength(1);
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: FIRST_GRACE_END,
    });
  });
  it('writes no payment for unverified or mismatched evidence', async () => {
    const { f, prepare, pay, kinds } = trialFixture();
    const quote = await prepare();
    await expect(pay(quote.id)).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    f.payments.verify.mockResolvedValue(
      verifiedQuote(quote, { amountMinor: '1' }),
    );
    await expect(pay(quote.id)).rejects.toThrow('BILLING_PAYMENT_UNVERIFIED');
    expect(kinds('paid')).toHaveLength(0);
    expect(f.lifecycle.reconcile).not.toHaveBeenCalled();
    expect(f.standing.apply).not.toHaveBeenCalled();
  });
  it('gives a prepared but unpaid period no access past the trial end and no grace', async () => {
    const { f, prepare, refresh, tick, kinds } = trialFixture();
    await prepare();
    await refresh();
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: TRIAL_END,
    });
    f.setNow(TRIAL_END);
    await refresh();
    expect(f.current).toMatchObject({
      standing: 'read_only',
      exportAllowed: true,
    });
    await tick();
    expect(f.current?.standing).toBe('read_only');
    expect(kinds('read_only')[0].payload).toMatchObject({
      effectiveAt: TRIAL_END,
    });
  });
  it('keeps a school with no period full until the trial end, then read-only', async () => {
    const { f, refresh, tick, kinds } = trialFixture();
    await refresh();
    expect(f.current).toMatchObject({
      standing: 'full',
      validUntil: TRIAL_END,
    });
    expect(kinds('reminder_due')).toHaveLength(0);
    f.setNow(TRIAL_END);
    await refresh();
    expect(f.current?.standing).toBe('read_only');
    await tick();
    expect(f.periods).toHaveLength(1);
    expect(f.current?.standing).toBe('read_only');
  });
  it('refuses early payment outside a trial and keeps the ordinary path due-only', async () => {
    const { f, prepare, kinds } = trialFixture();
    await expect(
      f.service.open(scope.tenantId, scope.schoolId, TRIAL_END),
    ).rejects.toThrow('BILLING_PERIOD_NOT_DUE');
    f.setNow(TRIAL_END);
    await expect(prepare()).rejects.toThrow('BILLING_TRIAL_ENDED');
    f.setNow(PAID_AT);
    f.scopes.resolve.mockResolvedValueOnce({ ...scope });
    await expect(prepare()).rejects.toThrow('BILLING_NOT_IN_TRIAL');
    f.scopes.resolve.mockResolvedValueOnce({
      ...scope,
      trialEndsAt: TRIAL_END,
    });
    await expect(prepare()).rejects.toThrow('BILLING_TRIAL_BOUNDARY_MISMATCH');
    expect(f.periods).toHaveLength(0);
    expect(kinds('opened')).toHaveLength(0);
  });
});
