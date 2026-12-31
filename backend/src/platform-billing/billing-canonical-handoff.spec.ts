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
const SECOND_SCHOOL = '99999999-9999-4999-8999-999999999999';

/** One tenant's canonical subscription and the billing periods of its schools. */
function tenancy(over: Record<string, unknown> = {}) {
  const life = makeTx(
    makeSubscription({
      current_period_end: new Date(school.firstStartsAt),
      ...over,
    }),
  );
  const books: { schoolId: string; f: ReturnType<typeof fixture> }[] = [];
  /** What the database answers for one school's term chain. */
  const chain = (schoolId: unknown) => {
    const others = books
      .filter((b) => b.schoolId !== schoolId)
      .flatMap((b) => b.f.periods.map((p) => p.id));
    const own = life.terms.filter((t) => !others.includes(String(t.intent_id)));
    return {
      ends_at: (own.at(-1)?.ends_at as Date | undefined) ?? null,
      shared: life.terms.some((t) => others.includes(String(t.intent_id))),
    };
  };
  life.tx.$queryRaw.mockImplementation(
    (strings: TemplateStringsArray, ...values: unknown[]) =>
      Promise.resolve(
        strings.join('?').includes('platform_billing_periods')
          ? [chain(values.at(-1))]
          : [{ now: new Date('2027-01-31T00:00:00.000Z') }],
      ),
  );
  return { life, books, chain };
}

async function canonical(
  over: Record<string, unknown> = {},
  tenant = tenancy(over),
  schoolId = school.schoolId,
) {
  const { life } = tenant;
  const own = { ...school, schoolId };
  const f = fixture();
  tenant.books.push({ schoolId, f });
  f.scopes.resolve.mockImplementation(() => Promise.resolve({ ...own }));
  const nextNo = () =>
    Math.max(0, ...life.terms.map((t) => Number(t.term_no))) + 1;
  const sql: BillingSql = {
    query<R extends QueryResultRow>(
      text: string,
      values: readonly unknown[] = [],
    ): Promise<{ rows: R[] }> {
      let rows: QueryResultRow[] | null = null;
      if (text.includes('AS term_end')) {
        const { ends_at, shared } = tenant.chain(schoolId);
        rows = [
          {
            status: life.state.sub.status,
            cancel_at_period_end: life.state.sub.cancel_at_period_end,
            current_period_end: shared
              ? null
              : life.state.sub.current_period_end,
            term_end: ends_at,
          },
        ];
      } else if (text.includes('AS held'))
        rows = tenant.books
          .filter(
            (b) =>
              b.schoolId !== schoolId &&
              b.f.events.some(
                (e) => e.kind === 'paid' && e.payload.providerRef === values[4],
              ),
          )
          .map(() => ({ held: 1 }));
      else if (text.includes('SELECT subscription_id FROM'))
        rows = [{ subscription_id: SUB_ID }];
      else if (
        text === 'SELECT gen_random_uuid() AS id' &&
        schoolId === SECOND_SCHOOL
      )
        rows = [
          { id: `77777777-7777-4777-8777-00000000000${f.periods.length + 1}` },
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
  const open = (start = school.firstStartsAt) =>
    service.open(school.tenantId, schoolId, start);
  /** The canonical intent that bills one of this school's periods. */
  const intentOf = (periodId: string) => {
    const term = life.terms.find((t) => t.intent_id === periodId);
    return life.intents.find((i) => i.term_id === term?.id)!;
  };
  const pay = async (providerRef: string) => {
    const period = f.periods[0];
    f.payments.verify.mockResolvedValueOnce({
      ...verified(period, {
        termId: '',
        intentId: '',
        effectId: String(intentOf(period.id).effect_id),
      }),
      tenantId: school.tenantId,
      schoolId,
      subscriptionId: school.subscriptionId,
      evidenceRef: `evidence-${providerRef}`,
      providerRef,
    });
    await service.verifiedPayment(
      school.tenantId,
      schoolId,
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
    intentOf,
    renewals: module.get(SaasRenewalService),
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
    refresh: () => service.refreshStanding(school.tenantId, schoolId),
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
          provider: 'practice',
          merchantAccountId: 'merchant-1',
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

describe('PBR-3: each school of a tenant is billed on its own period', () => {
  const FIRST_END = '2026-02-01T00:00:00.000Z';
  async function twoSchools() {
    const tenant = tenancy();
    const a = await canonical({}, tenant);
    const b = await canonical({}, tenant, SECOND_SCHOOL);
    return { a, b, life: tenant.life };
  }

  it('gives a second school its own period, term and intent from its own start', async () => {
    const { a, b, life } = await twoSchools();
    await a.open();
    await b.open();
    expect(a.f.periods).toHaveLength(1);
    expect(b.f.periods).toHaveLength(1);
    expect(
      life.terms.map((t) => [t.term_no, t.intent_id, t.starts_at]),
    ).toEqual([
      [1, a.f.periods[0].id, new Date(school.firstStartsAt)],
      [2, b.f.periods[0].id, new Date(school.firstStartsAt)],
    ]);
    expect(life.intents).toHaveLength(2);
  });
  it('lets one school pay without paying or restoring the other', async () => {
    const { a, b } = await twoSchools();
    await a.open();
    await b.open();
    await b.pay('provider-b');
    expect(b.intentOf(b.f.periods[0].id).status).toBe('settled');
    expect(a.intentOf(a.f.periods[0].id).status).toBe('pending');
    expect(a.paid()).toHaveLength(0);
    for (const s of [a, b]) {
      s.f.setNow('2026-01-20T00:00:00.000Z');
      await s.refresh();
    }
    expect(a.f.current?.standing).toBe('read_only');
    expect(b.f.current?.standing).toBe('full');
  });
  it('continues each school on its own chain', async () => {
    const { a, b, life } = await twoSchools();
    await a.open();
    await b.open();
    a.f.setNow(FIRST_END);
    b.f.setNow(FIRST_END);
    await a.open(FIRST_END);
    await b.open(FIRST_END);
    expect(life.terms.map((t) => t.term_no)).toEqual([1, 2, 3, 4]);
    expect(life.terms.slice(2).map((t) => t.starts_at)).toEqual([
      new Date(FIRST_END),
      new Date(FIRST_END),
    ]);
  });
  it('never lets one provider charge pay two schools', async () => {
    const { a, b } = await twoSchools();
    await a.open();
    await b.open();
    await a.pay('provider-1');
    await expect(b.pay('provider-1')).rejects.toThrow(
      'BILLING_PROVIDER_REF_REUSED',
    );
    expect(b.intentOf(b.f.periods[0].id).status).toBe('pending');
    expect(b.paid()).toHaveLength(0);
  });
  it('does not hand one school the term another took with the same number', async () => {
    const { a } = await twoSchools();
    const term = (intent_id: string) => ({
      intent_id,
      base_version: a.life.state.sub.version,
      term_no: 1,
      starts_at: school.firstStartsAt,
      ends_at: FIRST_END,
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
      currency: 'USD',
      amount: '102.00',
      method: 'provider' as const,
    });
    const job = { userId: null, kind: 'job' as const };
    await a.renewals.renew(
      SUB_ID,
      term('aaaaaaaa-aaaa-4aaa-8aaa-000000000001'),
      job,
      school.schoolId,
    );
    await expect(
      a.renewals.renew(
        SUB_ID,
        term('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'),
        job,
        SECOND_SCHOOL,
      ),
    ).rejects.toMatchObject({ code: 'SUBSCRIPTION.TERM_EXISTS' });
  });
});
