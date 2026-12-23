// The real feature-93 renewal and collection services over their in-memory
// Prisma fixture, behind the real billing adapter and orchestrator.
import { Test } from '@nestjs/testing';
import type { QueryResultRow } from 'pg';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SaasRenewalService } from '../subscriptions/lifecycle/saas-renewal.service';
import { SaasCollectionService } from '../subscriptions/lifecycle/saas-collection.service';
import {
  SUB_ID,
  TENANT,
  makeSubscription,
  makeTx,
} from '../subscriptions/lifecycle/saas-lifecycle-fixture.spec-helper';
import type { BillingDatabase, BillingSql } from './billing-database';
import { BillingPeriodService } from './billing-period.service';
import type { BillingLifecyclePort } from './billing-period.ports';
import { SaasBillingLifecycleAdapter } from './saas-billing-lifecycle.adapter';
import {
  fixture,
  scope,
  verified,
  verifiedQuote,
} from './billing-period.spec-helper';

const school = { ...scope, tenantId: TENANT, subscriptionId: SUB_ID };

async function canonical(over: Record<string, unknown> = {}) {
  const life = makeTx(
    makeSubscription({
      current_period_end: new Date(school.firstStartsAt),
      ...over,
    }),
  );
  const f = fixture();
  f.scopes.resolve.mockImplementation(() => Promise.resolve({ ...school }));
  const nextNo = () =>
    Math.max(0, ...life.terms.map((t) => Number(t.term_no))) + 1;
  const sql: BillingSql = {
    query<R extends QueryResultRow>(
      text: string,
      values: readonly unknown[] = [],
    ): Promise<{ rows: R[] }> {
      let rows: QueryResultRow[] | null = null;
      if (text.includes('AS term_end'))
        rows = [
          {
            status: life.state.sub.status,
            cancel_at_period_end: life.state.sub.cancel_at_period_end,
            current_period_end: life.state.sub.current_period_end,
            term_end: life.terms.at(-1)?.ends_at ?? null,
          },
        ];
      else if (text.includes('AS renewal_term_no'))
        rows = [
          {
            renewal_term_no:
              life.terms.find((t) => t.intent_id === values[2])?.term_no ??
              nextNo(),
          },
        ];
      else if (text.includes('MAX(term_no)')) rows = [{ term_no: nextNo() }];
      else if (text.includes('SELECT version'))
        rows = [{ version: life.state.sub.version }];
      else if (text.includes('SELECT provider_ref FROM'))
        rows = life.intents.filter(
          (i) =>
            i.id === values[2] &&
            (!text.includes("status='settled'") || i.status === 'settled'),
        );
      return rows
        ? Promise.resolve({ rows: rows as R[] })
        : f.sql.query<R>(text, values);
    },
  };
  const db: BillingDatabase = { transaction: (work) => work(sql) };
  const module = await Test.createTestingModule({
    providers: [
      SaasRenewalService,
      SaasCollectionService,
      { provide: PrismaService, useValue: life.prisma },
      { provide: AuditService, useValue: life.audit },
    ],
  }).compile();
  let afterFreeze = () => {};
  let afterReconcile = () => Promise.resolve();
  const adapter = new SaasBillingLifecycleAdapter(
    db,
    module.get(SaasRenewalService),
    module.get(SaasCollectionService),
  );
  const lifecycle: BillingLifecyclePort = {
    renew: (period) => {
      afterFreeze();
      return adapter.renew(period);
    },
    reconcile: async (period, link, payment) => {
      const held = await adapter.reconcile(period, link, payment);
      const hook = afterReconcile;
      afterReconcile = () => Promise.resolve();
      await hook();
      return held;
    },
  };
  const service = new BillingPeriodService(
    'practice',
    db,
    f.scopes,
    f.counts,
    f.prices,
    f.numbers,
    lifecycle,
    f.payments,
    f.standing,
  );
  const open = () =>
    service.open(school.tenantId, school.schoolId, school.firstStartsAt);
  const pay = async (providerRef: string) => {
    const period = f.periods[0];
    f.payments.verify.mockResolvedValueOnce({
      ...verified(period, {
        termId: '',
        intentId: '',
        effectId: String(life.intents[0].effect_id),
      }),
      tenantId: school.tenantId,
      subscriptionId: school.subscriptionId,
      evidenceRef: `evidence-${providerRef}`,
      providerRef,
    });
    await service.verifiedPayment(
      school.tenantId,
      school.schoolId,
      period.id,
      `evidence-${providerRef}`,
    );
  };
  const paid = () => f.events.filter((e) => e.kind === 'paid');
  // The operator's own route: canonical collection settles the billed intent.
  const settleByHand = (providerRef?: string) =>
    module.get(SaasCollectionService).reconcile(
      SUB_ID,
      String(life.intents[0].id),
      {
        effect_id: String(life.intents[0].effect_id),
        outcome: 'settled',
        evidence_ref: 'operator-evidence',
        settled_amount: '102.00',
        currency: 'USD',
        ...(providerRef === undefined ? {} : { provider_ref: providerRef }),
      },
      { userId: 'operator-user', kind: 'operator' },
    );
  return {
    f,
    life,
    open,
    pay,
    prepare: () =>
      service.openForTrialPayment(school.tenantId, school.schoolId),
    payId: (periodId: string) =>
      service.verifiedPayment(
        school.tenantId,
        school.schoolId,
        periodId,
        'payment-1',
      ),
    paid,
    settleByHand,
    refresh: () => service.refreshStanding(school.tenantId, school.schoolId),
    duringNextPayment: (hook: () => Promise<void>) => {
      afterReconcile = hook;
    },
    afterFreeze: (hook: () => void) => {
      afterFreeze = hook;
    },
  };
}

describe('R-AC1: a second verified charge for one period', () => {
  it('is recorded as an excess charge and refused; the first one converges', async () => {
    const c = await canonical();
    await c.open();
    await c.pay('provider-1');
    await expect(c.pay('provider-2')).rejects.toThrow('BILLING_EXCESS_CHARGE');
    await expect(c.pay('provider-2')).rejects.toThrow('BILLING_EXCESS_CHARGE');
    await c.pay('provider-1');
    expect(c.f.excess).toEqual([
      { period_id: c.f.periods[0].id, provider_ref: 'provider-2' },
    ]);
    expect(c.paid().map((e) => e.payload.providerRef)).toEqual(['provider-1']);
  });
  it('is judged by the canonical intent when the paid record was lost', async () => {
    const c = await canonical();
    await c.open();
    c.f.setStatementFailure(
      'INSERT INTO public.platform_billing_period_events',
    );
    await expect(c.pay('provider-1')).rejects.toThrow('database unavailable');
    c.f.setStatementFailure('');
    await expect(c.pay('provider-2')).rejects.toThrow('BILLING_EXCESS_CHARGE');
    expect(c.paid()).toHaveLength(0);
    await c.pay('provider-1');
    expect(c.paid().map((e) => e.payload.providerRef)).toEqual(['provider-1']);
  });
});

describe('R-AC3: a term that canonical renewal would refuse', () => {
  it.each([
    ['trialing', { status: 'trialing' }, 'STATE_NOT_RENEWABLE'],
    [
      'cancelled at period end',
      { cancel_at_period_end: true },
      'STATE_NOT_RENEWABLE',
    ],
    [
      'ending on another instant',
      { current_period_end: new Date('2026-01-02T00:00:00.000Z') },
      'TERM_NOT_CONTIGUOUS',
    ],
  ])('is not frozen or numbered (%s)', async (_name, over, refusal) => {
    const c = await canonical(over);
    const reserve = jest.spyOn(c.f.numbers, 'reserve');
    await expect(c.open()).rejects.toThrow(`BILLING_RENEWAL_${refusal}`);
    expect(c.f.periods).toHaveLength(0);
    expect(c.f.events).toHaveLength(0);
    expect(reserve).not.toHaveBeenCalled();
  });
});

describe('R-AC4: another term takes the number after the freeze', () => {
  it('still links the frozen period, with the next canonical number', async () => {
    const c = await canonical();
    c.afterFreeze(() => {
      if (!c.life.terms.length)
        c.life.terms.push({
          id: 'operator-term',
          term_no: 1,
          intent_id: 'operator-intent',
          ends_at: new Date(school.firstStartsAt),
        });
    });
    await c.open();
    expect(c.life.terms.map((t) => t.term_no)).toEqual([1, 2]);
    expect(c.f.events.filter((e) => e.kind === 'renewal_linked')).toHaveLength(
      1,
    );
    // A replay finds its own term by intent id and keeps its number.
    await c.open();
    expect(c.life.terms).toHaveLength(2);
  });
});

describe('PBR-2: an early payment through canonical renewal and collection', () => {
  it('creates no term until paid, then one settled term at the quoted amount', async () => {
    const trialEnd = '2026-02-15T00:00:00.000Z';
    const c = await canonical({ current_period_end: new Date(trialEnd) });
    c.f.scopes.resolve.mockImplementation(() =>
      Promise.resolve({
        ...school,
        firstStartsAt: trialEnd,
        trialEndsAt: trialEnd,
      }),
    );
    const quote = await c.prepare();
    expect(c.life.terms).toHaveLength(0);
    expect(c.life.intents).toHaveLength(0);
    c.f.payments.verify.mockResolvedValue(
      verifiedQuote(quote, {
        tenantId: school.tenantId,
        subscriptionId: school.subscriptionId,
      }),
    );
    await c.payId(quote.id);
    await c.payId(quote.id);
    expect(c.life.terms).toHaveLength(1);
    expect(c.life.intents).toMatchObject([
      { status: 'settled', provider_ref: 'provider-1' },
    ]);
    expect(String(c.life.intents[0].amount)).toBe('102');
    expect(c.paid()).toHaveLength(1);
    expect(c.life.state.sub.current_period_end?.toISOString()).toBe(
      quote.snapshot.endsAt,
    );
  });
});

describe('R-AC12: a hand settlement that holds no provider reference', () => {
  it.each([
    ['no', undefined],
    ['an empty', ''],
    ['a blank', '  '],
  ])(
    'does not turn the verified charge into excess (%s reference)',
    async (_name, ref) => {
      const c = await canonical();
      await c.open();
      await c.settleByHand(ref);
      await c.pay('provider-1');
      await c.pay('provider-1');
      expect(c.paid().map((e) => e.payload)).toEqual([
        {
          evidenceRef: 'evidence-provider-1',
          providerRef: 'provider-1',
          canonicalRef: 'unrecorded',
        },
      ]);
      expect(c.f.excess).toEqual([]);
      c.f.setNow('2026-01-20T00:00:00.000Z');
      await c.refresh();
      expect(c.f.current?.standing).toBe('full');
    },
  );
  it('keeps a different charge afterwards as excess', async () => {
    const c = await canonical();
    await c.open();
    await c.settleByHand();
    await c.pay('provider-1');
    await expect(c.pay('provider-2')).rejects.toThrow('BILLING_EXCESS_CHARGE');
    expect(c.paid().map((e) => e.payload.providerRef)).toEqual(['provider-1']);
    expect(c.f.excess).toEqual([
      { period_id: c.f.periods[0].id, provider_ref: 'provider-2' },
    ]);
  });
  it('pays once and keeps the other when two charges arrive together', async () => {
    const c = await canonical();
    await c.open();
    await c.settleByHand();
    // The second charge is applied whole while the first is between canonical
    // collection and its own record.
    c.duringNextPayment(() => c.pay('provider-2'));
    await expect(c.pay('provider-1')).rejects.toThrow('BILLING_EXCESS_CHARGE');
    expect(c.paid().map((e) => e.payload.providerRef)).toEqual(['provider-2']);
    expect(c.f.excess).toEqual([
      { period_id: c.f.periods[0].id, provider_ref: 'provider-1' },
    ]);
  });
  it('records nothing when the canonical intent is not settled', async () => {
    const c = await canonical();
    await c.open();
    // Canonical collection answers, but the intent stays pending.
    c.life.tx.collection_intents.updateMany.mockImplementationOnce(() =>
      Promise.resolve({ count: 1 }),
    );
    await expect(c.pay('provider-1')).rejects.toThrow(
      'BILLING_SETTLEMENT_UNCONFIRMED',
    );
    expect(c.paid()).toHaveLength(0);
    expect(c.f.excess).toEqual([]);
  });
});
