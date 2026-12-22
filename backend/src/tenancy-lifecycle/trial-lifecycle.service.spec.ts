import { TrialLifecycleService } from './trial-lifecycle.service';
import * as storage from './trial-lifecycle-sql.helper';
import * as payments from './trial-lifecycle-payment.helper';
import * as reminders from './trial-lifecycle-reminders.helper';
import { lifecycleRequestDigest } from './tenancy-lifecycle-intent.helper';
import {
  account,
  now,
  day,
  policy,
  scope,
  queuedSql,
  payment,
} from './trial-lifecycle.spec-helper';
import type {
  TrialOpeningPort,
  ServerVerifiedSchoolPaymentPort,
} from './trial-lifecycle.port';
jest.mock('./trial-lifecycle-sql.helper');
jest.mock('./trial-lifecycle-payment.helper');
jest.mock('./trial-lifecycle-reminders.helper');

function fixture() {
  jest.resetAllMocks();
  const { db, calls } = queuedSql();
  const owner = {
    subjectId: account().ownerId,
    emailIdentity: 'verified-email-1',
  };
  const opening: jest.Mocked<TrialOpeningPort> = {
    verifiedOwner: jest.fn().mockResolvedValue(owner),
    policy: jest.fn().mockResolvedValue(policy),
  };
  const provider: jest.Mocked<ServerVerifiedSchoolPaymentPort> = {
    verify: jest.fn().mockResolvedValue(payment()),
  };
  const runtime = { assertPractice: jest.fn() };
  const clock = { now: jest.fn(() => now) };
  const row = account({
    ownerDigest: lifecycleRequestDigest('SAAS_TRIAL_OWNER', {
      identity: owner.emailIdentity,
    }),
  });
  jest.mocked(storage.readTrialAccount).mockResolvedValue(row);
  jest.mocked(storage.readTrialOffer).mockResolvedValue({
    id: policy.offerId,
    version: 1,
    trialDays: 30,
    amount: '7500.00',
    currency: 'KES',
  });
  jest.mocked(payments.applyVerifiedTrialPayment).mockResolvedValue('applied');
  jest
    .mocked(reminders.trialReminders)
    .mockResolvedValue([{ kind: 'trial', point: 7, due_at: now }]);
  const service = new TrialLifecycleService(
    db,
    opening,
    provider,
    runtime,
    clock,
  );
  return { service, opening, provider, runtime, clock, row, owner, db, calls };
}
describe('practice school lifecycle server handoffs', () => {
  it('point 1 mutation duration: opens from the versioned offer at the server clock, atomically with account and audit', async () => {
    const f = fixture();
    jest
      .mocked(storage.readTrialAccount)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(f.row);
    await expect(f.service.open(scope)).resolves.toMatchObject({
      mode: 'trial',
      daysLeft: 30,
    });
    expect(storage.insertTrialAccount).toHaveBeenCalledWith(
      f.db,
      scope,
      { subjectId: f.owner.subjectId, digest: f.row.ownerDigest },
      policy,
      now,
      new Date(now.getTime() + 30 * day),
    );
    expect(storage.trialAudit).toHaveBeenCalledWith(
      f.db,
      scope,
      'SAAS_TRIAL_START',
      f.row.trialId,
      { operation: 'BP-SAAS-TRIAL-001', policy_version: 'price-v1' },
    );
    expect(storage.requireUnopenedSchool).toHaveBeenCalledWith(f.db, scope);
    expect(f.opening.verifiedOwner).toHaveBeenCalledWith(scope);
    expect(f.opening.policy).toHaveBeenCalledWith(scope);
    jest
      .mocked(storage.readTrialAccount)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(f.row);
    jest.mocked(storage.readTrialOffer).mockResolvedValueOnce({
      id: policy.offerId,
      version: 1,
      trialDays: 12,
      amount: '7500',
      currency: 'KES',
    });
    await f.service.open(scope);
    expect(storage.insertTrialAccount).toHaveBeenLastCalledWith(
      f.db,
      scope,
      { subjectId: f.owner.subjectId, digest: f.row.ownerDigest },
      policy,
      now,
      new Date(now.getTime() + 12 * day),
    );
  });
  it('replayed opening never extends or rewrites a trial, including after expiry', async () => {
    const f = fixture();
    f.clock.now.mockReturnValue(f.row.endsAt);
    await expect(f.service.open(scope)).resolves.toMatchObject({
      mode: 'read_only',
    });
    expect(storage.insertTrialAccount).not.toHaveBeenCalled();
    expect(storage.trialAudit).not.toHaveBeenCalled();
  });
  it.each(['ownerDigest', 'ownerId'] as const)(
    'a different %s cannot replay an opening',
    async (field) => {
      const f = fixture();
      jest
        .mocked(storage.readTrialAccount)
        .mockResolvedValue({ ...f.row, [field]: 'other' });
      await expect(f.service.open(scope)).rejects.toThrow('TRIAL_NOT_ELIGIBLE');
    },
  );
  it('requires both verified owner proof and versioned commercial policy', async () => {
    const f = fixture();
    f.opening.verifiedOwner.mockResolvedValueOnce(null);
    await expect(f.service.open(scope)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
    f.opening.verifiedOwner.mockResolvedValueOnce({
      ...f.owner,
      emailIdentity: '',
    });
    await expect(f.service.open(scope)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
    f.opening.policy.mockResolvedValueOnce(null);
    await expect(f.service.open(scope)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
    expect(storage.insertTrialAccount).not.toHaveBeenCalled();
  });
  it.each([null, 0, -1])(
    'refuses missing or invalid trial days %s',
    async (trialDays) => {
      const f = fixture();
      jest.mocked(storage.readTrialAccount).mockResolvedValueOnce(null);
      jest.mocked(storage.readTrialOffer).mockResolvedValue({
        id: policy.offerId,
        version: 1,
        trialDays,
        amount: '7500',
        currency: 'KES',
      });
      await expect(f.service.open(scope)).rejects.toThrow(
        'TRIAL_OFFER_UNAVAILABLE',
      );
    },
  );
  it('failed opening readback rejects and is rolled back by the database adapter', async () => {
    const f = fixture();
    jest.mocked(storage.readTrialAccount).mockResolvedValue(null);
    await expect(f.service.open(scope)).rejects.toThrow(
      'TRIAL_OPENING_UNAVAILABLE',
    );
  });
  it('point 5: portal read returns the same access decision and durable in-app reminders', async () => {
    const f = fixture();
    await expect(f.service.read(scope)).resolves.toMatchObject({
      access: { mode: 'trial', daysLeft: 30 },
      reminders: [{ kind: 'trial', point: 7 }],
    });
    expect(reminders.trialReminders).toHaveBeenCalledWith(f.db, f.row, now);
    jest.mocked(storage.readTrialAccount).mockResolvedValue(null);
    await expect(f.service.read(scope)).rejects.toThrow(
      'TRIAL_SCOPE_UNAVAILABLE',
    );
  });
  it('point 4 mutation verification: redirect or unverified payment never enters the activation transaction', async () => {
    const f = fixture();
    f.provider.verify.mockResolvedValueOnce(null);
    await expect(f.service.payment(scope, 'payment-1')).rejects.toThrow(
      'TRIAL_PAYMENT_UNVERIFIED',
    );
    expect(storage.lockTrialSchool).not.toHaveBeenCalled();
    expect(payments.applyVerifiedTrialPayment).not.toHaveBeenCalled();
  });
  it('binds the exact authenticated scope and payment reference across the server verification handoff', async () => {
    const f = fixture();
    await expect(f.service.payment(scope, 'payment-1')).resolves.toBe(
      'applied',
    );
    expect(f.provider.verify).toHaveBeenCalledWith(scope, 'payment-1');
    expect(payments.applyVerifiedTrialPayment).toHaveBeenCalledWith(
      f.db,
      scope,
      f.row,
      payment(),
      now,
    );
    f.provider.verify.mockResolvedValueOnce(payment({ paymentRef: 'other' }));
    await expect(f.service.payment(scope, 'payment-1')).rejects.toThrow(
      'TRIAL_PAYMENT_MISMATCH',
    );
    jest.mocked(storage.readTrialAccount).mockResolvedValue(null);
    await expect(f.service.payment(scope, 'payment-1')).rejects.toThrow(
      'TRIAL_SCOPE_UNAVAILABLE',
    );
  });
  it('capped trial SMS reservation checks units and the persisted allowance before charging', async () => {
    const f = fixture();
    await f.service.reserveTrialSms(scope, 20);
    expect(f.calls[0].text).toContain('sms_used = sms_used +');
    expect(f.calls[0].values).toEqual([20, scope.tenantId, scope.schoolId]);
    for (const units of [0, -1, 0.5, NaN, 21])
      await expect(f.service.reserveTrialSms(scope, units)).rejects.toThrow(
        'TRIAL_SMS_UNAVAILABLE',
      );
    f.clock.now.mockReturnValue(f.row.endsAt);
    await expect(f.service.reserveTrialSms(scope, 1)).rejects.toThrow(
      'TRIAL_SMS_UNAVAILABLE',
    );
    jest.mocked(storage.readTrialAccount).mockResolvedValue(null);
    await expect(f.service.reserveTrialSms(scope, 1)).rejects.toThrow(
      'TRIAL_SMS_UNAVAILABLE',
    );
    expect(f.calls).toHaveLength(1);
  });
  it('practice refusal precedes every read, mutation and provider call', async () => {
    const f = fixture();
    f.runtime.assertPractice.mockImplementation(() => {
      throw new Error('PRACTICE_ONLY');
    });
    for (const call of [
      () => f.service.open(scope),
      () => f.service.read(scope),
      () => f.service.payment(scope, 'payment-1'),
      () => f.service.reserveTrialSms(scope, 1),
    ])
      await expect(call()).rejects.toThrow('PRACTICE_ONLY');
    expect(storage.lockTrialSchool).not.toHaveBeenCalled();
    expect(f.provider.verify).not.toHaveBeenCalled();
  });
});
