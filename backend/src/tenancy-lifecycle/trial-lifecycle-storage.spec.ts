import { Prisma } from '@prisma/client';
import {
  PrismaTrialDatabase,
  lockTrialSchool,
  readTrialAccount,
  readTrialOffer,
  requireUnopenedSchool,
  insertTrialAccount,
  trialAudit,
} from './trial-lifecycle-sql.helper';
import { applyVerifiedTrialPayment } from './trial-lifecycle-payment.helper';
import { trialReminders } from './trial-lifecycle-reminders.helper';
import {
  account,
  day,
  now,
  payment,
  policy,
  queuedSql,
  scope,
} from './trial-lifecycle.spec-helper';

/** The receipt row a first application of payment() leaves behind. */
const stored = () => ({
  effect_id: payment().effectId,
  quote_id: payment().quoteId,
  provider: payment().provider,
  merchant_account_id: payment().merchantRef,
  payment_ref: payment().paymentRef,
});

describe('trial SQL storage and payment/reminder effects', () => {
  it('Prisma database adapter carries parameterized queries through the same transaction', async () => {
    const query = jest.fn().mockResolvedValue([{ id: 'row' }]);
    const prisma = {
      $queryRaw: query,
      $transaction: jest
        .fn()
        .mockImplementation(
          async (
            work: (tx: { $queryRaw: typeof query }) => Promise<object[]>,
          ) => work({ $queryRaw: query }),
        ),
    };
    const db = new PrismaTrialDatabase(prisma);
    const sql = Prisma.sql`SELECT ${'value'}`;
    await expect(db.query(sql)).resolves.toEqual([{ id: 'row' }]);
    await expect(db.transaction((tx) => tx.query(sql))).resolves.toEqual([
      { id: 'row' },
    ]);
    expect(query).toHaveBeenNthCalledWith(1, sql);
    expect(query).toHaveBeenNthCalledWith(2, sql);
  });
  it('locks and reads only an explicit tenant/school pair and refuses a missing pair', async () => {
    const f = queuedSql([[{ id: scope.tenantId }], [account()], []]);
    await lockTrialSchool(f.db, scope);
    await expect(readTrialAccount(f.db, scope)).resolves.toEqual(account());
    await expect(readTrialAccount(f.db, scope)).resolves.toBeNull();
    for (const call of f.calls)
      expect(call.values).toEqual([scope.tenantId, scope.schoolId]);
    expect(f.calls[0].text).toContain('FOR UPDATE OF t');
    await expect(lockTrialSchool(f.db, scope)).rejects.toThrow(
      'TRIAL_SCOPE_UNAVAILABLE',
    );
    await expect(requireUnopenedSchool(f.db, scope)).rejects.toThrow(
      'TRIAL_NOT_ELIGIBLE',
    );
    const unopened = queuedSql([[{ id: scope.tenantId }]]);
    await expect(
      requireUnopenedSchool(unopened.db, scope),
    ).resolves.toBeUndefined();
    expect(unopened.calls[0].text).toContain("t.status = 'pending'");
    expect(unopened.calls[0].text).toContain('NOT EXISTS');
  });
  it('offer matching binds tenant, version, country, currency and the opening validity window', async () => {
    const offer = {
      id: policy.offerId,
      version: 1,
      trialDays: 30,
      amount: '7500',
      currency: 'KES',
    };
    const f = queuedSql([[offer], [offer], []]);
    await expect(
      readTrialOffer(f.db, scope, policy.offerId, 1, now),
    ).resolves.toEqual(offer);
    await readTrialOffer(f.db, scope, policy.offerId, 1);
    expect(f.calls[0].values).toEqual([
      scope.tenantId,
      policy.offerId,
      1,
      now,
      now,
      now,
    ]);
    expect(f.calls[1].values).toContain(null);
    await expect(
      readTrialOffer(f.db, scope, policy.offerId, 1),
    ).rejects.toThrow('TRIAL_OFFER_UNAVAILABLE');
  });
  it('start reuses tenant_trials and writes immutable policy and scoped lifecycle audit', async () => {
    const f = queuedSql();
    const row = account();
    await insertTrialAccount(
      f.db,
      scope,
      { subjectId: row.ownerId, digest: 'owner-1' },
      policy,
      now,
      row.endsAt,
    );
    await trialAudit(f.db, scope, 'SAAS_TRIAL_START', row.trialId, {
      operation: 'BP-SAAS-TRIAL-001',
    });
    expect(f.calls).toHaveLength(3);
    expect(f.calls[0].text).toContain('INSERT INTO public.tenant_trials');
    expect(f.calls[0].values).toContain(JSON.stringify(policy));
    expect(f.calls[1].text).toContain("AND status = 'pending'");
    expect(f.calls[2].values).toEqual([
      scope.tenantId,
      null,
      'SAAS_TRIAL_START',
      'tenant_trial',
      row.trialId,
      JSON.stringify({ operation: 'BP-SAAS-TRIAL-001' }),
      'success',
    ]);
  });
  it('point 4 mutation early payment: paid period starts at trial end, not at checkout or payment day', async () => {
    const row = account();
    const f = queuedSql([
      [],
      [{ amount: '7500.00', currency: 'KES' }],
      [{ effect_id: payment().effectId }],
    ]);
    await expect(
      applyVerifiedTrialPayment(f.db, scope, row, payment(), now),
    ).resolves.toBe('applied');
    expect(f.calls).toHaveLength(6);
    expect(f.calls[2].values).toContainEqual(row.endsAt);
    expect(f.calls[2].values).toContainEqual(
      new Date(row.endsAt.getTime() + 90 * day),
    );
    expect(f.calls[3].values).toContainEqual(row.endsAt);
    expect(f.calls[4].text).not.toContain('SET status');
    expect(f.calls[5].values).toContain('SAAS_TRIAL_PAYMENT_VERIFIED');
  });
  it('late verified payment reopens immediately; renewal keeps the current paid start', async () => {
    const at = new Date(account().endsAt.getTime() + day);
    const f = queuedSql([
      [],
      [{ amount: '7500', currency: 'KES' }],
      [{ effect_id: payment().effectId }],
    ]);
    await applyVerifiedTrialPayment(f.db, scope, account(), payment(), at);
    expect(f.calls[2].values).toContainEqual(at);
    const paidEnd = new Date(now.getTime() + 90 * day);
    const second = queuedSql([
      [],
      [{ amount: '7500', currency: 'KES' }],
      [{ effect_id: payment().effectId }],
    ]);
    await applyVerifiedTrialPayment(
      second.db,
      scope,
      account({
        paidStartsAt: now,
        paidEndsAt: paidEnd,
        subscriptionStatus: 'active',
      }),
      payment(),
      now,
    );
    expect(second.calls[2].values).toContainEqual(paidEnd);
    expect(second.calls[3].values).toContainEqual(now);
  });
  it('point 4 mutation replay: duplicate effect, quote or provider payment performs zero writes', async () => {
    const f = queuedSql([[stored()]]);
    await expect(
      applyVerifiedTrialPayment(f.db, scope, account(), payment(), now),
    ).resolves.toBe('replayed');
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].text).toContain('OR quote_id');
    expect(f.calls[0].text).toContain('merchant_account_id');
  });
  it.each([
    [{ effect_id: '88888888-8888-4888-8888-888888888888' }],
    [{ payment_ref: 'another-reference' }],
    [{ quote_id: '88888888-8888-4888-8888-888888888888' }],
    [{ merchant_account_id: 'merchant-2' }],
    [{ provider: 'other-provider' }],
  ])(
    'INV-MONEY-072 a second payment that only shares a key needs reconciliation %j',
    async (differs) => {
      const f = queuedSql([[{ ...stored(), ...differs }]]);
      await expect(
        applyVerifiedTrialPayment(f.db, scope, account(), payment(), now),
      ).rejects.toThrow('TRIAL_PAYMENT_RECONCILIATION_REQUIRED');
      expect(f.calls).toHaveLength(1);
    },
  );
  it('BP-SAAS-TRIAL-001 a reference another school holds applies nothing to this one', async () => {
    // The insert stores no row: the key or the platform-wide constraint holds it.
    const f = queuedSql([[], [{ amount: '7500', currency: 'KES' }], []]);
    await expect(
      applyVerifiedTrialPayment(f.db, scope, account(), payment(), now),
    ).rejects.toThrow('TRIAL_PAYMENT_CLAIMED');
    expect(f.calls).toHaveLength(3);
    expect(f.calls[2].text).toContain('ON CONFLICT DO NOTHING');
  });
  it.each([
    { tenantId: 'other' },
    { schoolId: 'other' },
    { merchantRef: '' },
    { provider: '' },
    { paymentRef: '' },
    { periodDurationMs: 0 },
    { periodDurationMs: 0.5 },
  ])('refuses a mismatched or incomplete payment %j', async (bad) => {
    const f = queuedSql();
    await expect(
      applyVerifiedTrialPayment(f.db, scope, account(), payment(bad), now),
    ).rejects.toThrow('TRIAL_PAYMENT_MISMATCH');
    expect(f.calls).toHaveLength(0);
  });
  it.each([
    { amount: null, currency: 'KES' },
    { amount: '10', currency: 'KES' },
    { amount: '0', currency: 'KES' },
    { amount: '7500', currency: 'USD' },
  ])(
    'refuses payment not matching immutable accepted offer %j',
    async (offer) => {
      const f = queuedSql([[], [offer]]);
      const result = payment({ amount: offer.amount === '0' ? '0' : '7500' });
      await expect(
        applyVerifiedTrialPayment(f.db, scope, account(), result, now),
      ).rejects.toThrow('TRIAL_PAYMENT_MISMATCH');
      expect(f.calls).toHaveLength(2);
    },
  );
  it.each(['suspended', 'cancelled'])(
    'does not undo an independently %s subscription',
    async (subscriptionStatus) => {
      const f = queuedSql([[], [{ amount: '7500', currency: 'KES' }]]);
      await expect(
        applyVerifiedTrialPayment(
          f.db,
          scope,
          account({ subscriptionStatus }),
          payment(),
          now,
        ),
      ).rejects.toThrow('TRIAL_PAYMENT_RECONCILIATION_REQUIRED');
    },
  );
  it('rejects a period outside the representable clock range before persisting', async () => {
    const f = queuedSql([[], [{ amount: '7500', currency: 'KES' }]]);
    await expect(
      applyVerifiedTrialPayment(
        f.db,
        scope,
        account(),
        payment({ periodDurationMs: Number.MAX_SAFE_INTEGER }),
        now,
      ),
    ).rejects.toThrow('TRIAL_PAYMENT_MISMATCH');
  });
  it('point 5 mutation reminder: records 7, 3 and 1 day thresholds in-app with durable deduplication', async () => {
    const row = account();
    const at = new Date(row.endsAt.getTime() - day);
    const f = queuedSql([
      [],
      [],
      [],
      [{ kind: 'trial', point: 1, due_at: at }],
    ]);
    await expect(trialReminders(f.db, row, at)).resolves.toEqual([
      { kind: 'trial', point: 1, due_at: at },
    ]);
    expect(f.calls).toHaveLength(4);
    expect(f.calls.slice(0, 3).map((c) => c.values[4])).toEqual([7, 3, 1]);
    for (const call of f.calls.slice(0, 3)) {
      expect(call.text).toContain('ON CONFLICT DO NOTHING');
      expect(call.text).toContain("'in_app'");
    }
    const before = queuedSql();
    await trialReminders(before.db, row, now);
    expect(before.calls).toHaveLength(1);
  });
  it('paid renewal reminders catch up durably but early payment suppresses trial reminders', async () => {
    const row = account({
      subscriptionStatus: 'past_due',
      paidEndsAt: new Date(now.getTime() + 90 * day),
    });
    const f = queuedSql();
    await trialReminders(
      f.db,
      row,
      new Date(row.paidEndsAt!.getTime() + 13 * day),
    );
    expect(f.calls).toHaveLength(4);
    expect(f.calls.slice(0, 3).map((c) => c.values[2])).toEqual([
      'renewal',
      'renewal',
      'renewal',
    ]);
    const cancelled = queuedSql();
    await trialReminders(
      cancelled.db,
      { ...row, subscriptionStatus: 'cancelled' },
      row.endsAt,
    );
    expect(cancelled.calls).toHaveLength(1);
  });
});
