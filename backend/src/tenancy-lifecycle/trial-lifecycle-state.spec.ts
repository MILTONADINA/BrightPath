import { TrialLifecycleAccess } from './trial-lifecycle-access.helper';
import {
  trialAccessAt,
  requireTrialWrite,
} from './trial-lifecycle-state.helper';
import { requireTrialPolicy } from './trial-policy.helper';
import { UnconfiguredSchoolPayment } from './trial-lifecycle.port';
import {
  account,
  day,
  now,
  policy,
  scope,
} from './trial-lifecycle.spec-helper';

describe('trial lifecycle clock and single request decision', () => {
  it('point 1: uses stored trial start/end and never turns an expired trial into grace', () => {
    const row = account();
    expect(trialAccessAt(row, now)).toMatchObject({
      mode: 'trial',
      daysLeft: 30,
      smsRemaining: 20,
    });
    expect(trialAccessAt(row, new Date(now.getTime() - 1)).mayWrite).toBe(
      false,
    );
    expect(
      trialAccessAt({ ...row, trialState: 'cancelled' }, now).mayWrite,
    ).toBe(false);
    expect(
      trialAccessAt(row, new Date(row.endsAt.getTime() + day)),
    ).toMatchObject({ mode: 'read_only', daysLeft: 0 });
  });
  it('point 2 mutation boundary: day 30 minus one second writes; exactly day 30 is read-only with export', () => {
    const row = account();
    const before = trialAccessAt(row, new Date(row.endsAt.getTime() - 1000));
    expect(before.mayWrite).toBe(true);
    expect(before.validUntilMs).toBe(row.endsAt.getTime());
    expect(before.daysLeft).toBe(1);
    expect(() =>
      requireTrialWrite(before, new Date(row.endsAt.getTime() - 1000)),
    ).not.toThrow();
    const ended = trialAccessAt(row, row.endsAt);
    expect(ended).toMatchObject({
      mayWrite: false,
      mayRead: true,
      mayExport: true,
      daysLeft: 0,
    });
    expect(() => requireTrialWrite(ended, row.endsAt)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'SUBSCRIPTION.INACTIVE' }),
      }),
    );
    expect(() => requireTrialWrite(before, row.endsAt)).toThrow();
  });
  it('point 3 mutation grace: a proven paid end gets exactly 14 days, not a millisecond longer', () => {
    const row = account({
      paidStartsAt: now,
      paidEndsAt: new Date(now.getTime() + 90 * day),
      subscriptionStatus: 'active',
    });
    const end = row.paidEndsAt!;
    expect(trialAccessAt(row, new Date(end.getTime() - 1)).mode).toBe('paid');
    expect(trialAccessAt(row, end).mode).toBe('grace');
    expect(
      trialAccessAt(
        { ...row, subscriptionStatus: 'past_due' },
        new Date(end.getTime() + 14 * day - 1),
      ),
    ).toMatchObject({
      mode: 'grace',
      mayWrite: true,
      validUntilMs: end.getTime() + 14 * day,
    });
    expect(
      trialAccessAt(row, new Date(end.getTime() + 14 * day)),
    ).toMatchObject({ mode: 'read_only', mayWrite: false, mayExport: true });
    expect(
      trialAccessAt({ ...row, subscriptionStatus: 'cancelled' }, end).mode,
    ).toBe('read_only');
    expect(trialAccessAt({ ...row, paidStartsAt: null }, end).mode).toBe(
      'read_only',
    );
    expect(
      trialAccessAt({ ...row, paidStartsAt: new Date(end.getTime() + 1) }, end)
        .mode,
    ).toBe('read_only');
  });
  it.each(['restricted', 'suspended', 'archived', 'pending'])(
    'payment never lifts tenant %s',
    (tenantStatus) => {
      expect(
        trialAccessAt(
          account({
            tenantStatus,
            paidStartsAt: now,
            paidEndsAt: new Date(now.getTime() + day),
            subscriptionStatus: 'active',
          }),
          now,
        ),
      ).toMatchObject({
        mode: 'restricted',
        mayRead: false,
        mayWrite: false,
        mayExport: false,
      });
    },
  );
  it.each(['suspended', 'expired'])(
    'independent subscription %s is not silently lifted',
    (subscriptionStatus) => {
      expect(trialAccessAt(account({ subscriptionStatus }), now).mayWrite).toBe(
        false,
      );
    },
  );
  it('inactive tenant and spent SMS never acquire authority', () => {
    expect(trialAccessAt(account({ tenantActive: false }), now).mode).toBe(
      'restricted',
    );
    expect(
      trialAccessAt(account({ tenantStatus: 'trial', smsUsed: 20 }), now)
        .smsRemaining,
    ).toBe(0);
  });
  it('point 2: guard and snapshot share one in-flight read and refuse an expired held decision', async () => {
    let at = now;
    const row = account();
    const source = {
      read: jest.fn(async () => ({ access: trialAccessAt(row, at) })),
    };
    const access = new TrialLifecycleAccess(source, { now: () => at });
    const request = {};
    const snapshot = access.forRequest(request, scope);
    await access.requireWrite(request, scope);
    expect(await snapshot).toBe(await access.forRequest(request, scope));
    expect(source.read).toHaveBeenCalledTimes(1);
    expect(Object.isFrozen(await snapshot)).toBe(true);
    at = row.endsAt;
    await expect(access.requireWrite(request, scope)).rejects.toThrow();
    expect(() =>
      access.forRequest(request, { ...scope, schoolId: 'other' }),
    ).toThrow('TRIAL_SCOPE_UNAVAILABLE');
    expect(() =>
      access.forRequest(request, { ...scope, tenantId: 'other' }),
    ).toThrow('TRIAL_SCOPE_UNAVAILABLE');
  });
  it('point 4: no negative cache delays reopening on the next request after verified payment', async () => {
    let row = account();
    const at = row.endsAt;
    const access = new TrialLifecycleAccess(
      { read: async () => ({ access: trialAccessAt(row, at) }) },
      { now: () => at },
    );
    await expect(access.requireWrite({}, scope)).rejects.toThrow();
    row = {
      ...row,
      paidStartsAt: at,
      paidEndsAt: new Date(at.getTime() + 90 * day),
      subscriptionStatus: 'active',
    };
    await expect(access.requireWrite({}, scope)).resolves.toBeUndefined();
  });
  it('unconfigured payment verification never manufactures a paid result', async () => {
    await expect(new UnconfiguredSchoolPayment().verify()).resolves.toBeNull();
  });
  it('versioned policy is checked rather than silently defaulted', () => {
    expect(() => requireTrialPolicy(policy)).not.toThrow();
    for (const bad of [
      { version: '' },
      { offerVersion: 0 },
      { graceDays: -1 },
      { graceDays: 367 },
      { smsAllowance: -1 },
      { trialReminderDays: [NaN] },
    ]) {
      expect(() => requireTrialPolicy({ ...policy, ...bad })).toThrow(
        'TRIAL_POLICY_UNAVAILABLE',
      );
    }
  });
});
