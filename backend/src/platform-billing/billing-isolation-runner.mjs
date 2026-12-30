// Tenant/school isolation and early payment on the replayed chain. No application
// environment or hosted I/O. Prints one JSON object of observations; the jest file judges them.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const {
  periodRows,
} = require('./billing-runner.spec-helper.ts');
const { BillingPeriodService } = require('./billing-period.service.ts');
const { BillingPeriodStore } = require('./billing-period.store.ts');
const { PgBillingDatabase } = require('./billing-database.ts');
const { PracticeInvoiceNumbers } = require('./billing-period.ports.ts');
const {
  SaasBillingLifecycleAdapter,
} = require('./saas-billing-lifecycle.adapter.ts');
const {
  schoolChainEnd,
} = require('../subscriptions/lifecycle/saas-renewal-chain.helper.ts');
const input = JSON.parse(
  await new Promise((resolve) => {
    let text = '';
    process.stdin.on('data', (chunk) => {
      text += chunk;
    });
    process.stdin.on('end', () => resolve(text));
  }),
);
const { replayChain } = await import(pathToFileURL(input.replayScript).href);
const { db, failures } = await replayChain(input.migrations);
const out = { chainFailures: failures.length };
const uuid = (n) => `${n}0000000-0000-4000-8000-00000000000${n}`;
const START = '2026-01-01T00:00:00.000Z';
const TRIAL_END = '2026-01-31T00:00:00.000Z';
let now = new Date(START);
const scopeOf = (tenantId, schoolId, subscriptionId, extra = {}) => ({
  tenantId,
  schoolId,
  subscriptionId,
  country: 'US',
  firstStartsAt: START,
  planVersion: 'all-modules-v1',
  ...extra,
});
const [tenantA, tenantB, tenantC] = [uuid(1), uuid(2), uuid(3)];
const A = scopeOf(tenantA, uuid(4), uuid(5));
const B = scopeOf(tenantB, uuid(6), uuid(7));
const sibling = uuid(8);
const C = scopeOf(tenantC, uuid(9), 'a0000000-0000-4000-8000-00000000000a', {
  firstStartsAt: TRIAL_END,
  trialEndsAt: TRIAL_END,
});
const seedSchool = (tenantId, schoolId) =>
  db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School','school')`,
      [schoolId, tenantId],
    );
    await tx.query(
      `INSERT INTO public.schools(tenant_id,organization_id,name,type,level) VALUES($1,$2,'School','k12','secondary')`,
      [tenantId, schoolId],
    );
  });
const database = new PgBillingDatabase({
  connect: async () => ({
    query: async (text, values = []) =>
      text === 'SELECT clock_timestamp() AS now'
        ? { rows: [{ now }] }
        : db.query(text, values),
    release: () => {},
  }),
});
const TABLES = [
  'platform_billing_accounts',
  'platform_billing_periods',
  'platform_billing_period_events',
  'platform_billing_standing_revisions',
  'subscription_terms',
  'collection_intents',
];
const state = async () => {
  const all = {};
  for (const table of TABLES)
    all[table] = (
      await db.query(
        `SELECT to_jsonb(t) AS row FROM public.${table} t ORDER BY 1`,
      )
    ).rows;
  return JSON.stringify(all);
};
const code = async (work) => {
  try {
    await work();
    return 'resolved';
  } catch (error) {
    return error.code && String(error.code).startsWith('BILLING_')
      ? error.code
      : `database: ${error.message}`;
  }
};
try {
  for (const [scope, slug] of [
    [A, 'iso-a'],
    [B, 'iso-b'],
    [C, 'iso-c'],
  ]) {
    await db.query(
      `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,$2,'school',$2,'US')`,
      [scope.tenantId, slug],
    );
    await seedSchool(scope.tenantId, scope.schoolId);
    await db.query(
      `INSERT INTO public.tenant_subscription(id,tenant_id,status,current_period_start,current_period_end) VALUES ($1,$2,'active','2025-12-01T00:00:00Z',$3)`,
      [scope.subscriptionId, scope.tenantId, scope.firstStartsAt],
    );
  }
  await seedSchool(tenantA, sibling);
  const lifecycleStub = {
    renew: async (subscriptionId, dto) => {
      const scope = [A, B, C].find((s) => s.subscriptionId === subscriptionId);
      const term = (
        await db.query(
          `INSERT INTO public.subscription_terms(tenant_id,subscription_id,term_no,starts_at,ends_at,plan_version_id,price_version_id,currency,amount,status,source,intent_id,request_digest)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending_collection','renewal',$10,$11) RETURNING id`,
          [
            scope.tenantId,
            subscriptionId,
            dto.term_no,
            dto.starts_at,
            dto.ends_at,
            dto.plan_version_id,
            dto.price_version_id,
            dto.currency,
            dto.amount,
            dto.intent_id,
            '0'.repeat(64),
          ],
        )
      ).rows[0];
      const intent = (
        await db.query(
          `INSERT INTO public.collection_intents(tenant_id,subscription_id,term_id,amount,currency,method,status,effect_id)
           VALUES ($1,$2,$3,$4,$5,'provider','pending',gen_random_uuid()) RETURNING id, effect_id`,
          [scope.tenantId, subscriptionId, term.id, dto.amount, dto.currency],
        )
      ).rows[0];
      return { term: { id: term.id }, collection_intent: intent };
    },
  };
  let resolved = null;
  let evidence = null;
  let verifications = 0;
  // Like the canonical service: the settling provider reference stays on the intent.
  const adapter = new SaasBillingLifecycleAdapter(database, lifecycleStub, {
    reconcile: async (_subscriptionId, intentId, dto) => {
      await db.query(
        `UPDATE public.collection_intents SET status='settled',evidence_ref=$1,settled_amount=$2,provider_ref=$3 WHERE id=$4 AND status='pending'`,
        [dto.evidence_ref, dto.settled_amount, dto.provider_ref, intentId],
      );
      return {};
    },
  });
  const service = new BillingPeriodService(
    'practice',
    database,
    { resolve: async () => resolved },
    {
      count: async (_s, cutoff) => ({
        count: 51,
        cutoff,
        sourceVersion: 'enrolment-v1',
        evidenceRef: 'count-1',
      }),
    },
    {
      at: async () => ({
        version: 'prices-v1',
        regionVersion: 'regions-v1',
        region: 'world',
        country: 'US',
        cadence: 'month',
        currency: 'USD',
        rateMinor: '200',
        minimumMinor: '10000',
        effectiveAt: '2025-12-01T00:00:00.000Z',
        tax: { status: 'undetermined', rate: null },
      }),
    },
    new PracticeInvoiceNumbers(),
    adapter,
    {
      verify: async () => {
        verifications += 1;
        return evidence;
      },
    },
    { apply: async () => {} },
  );
  const as = (scope) => {
    resolved = scope;
    return [scope.tenantId, scope.schoolId];
  };
  await db.exec('SET ROLE service_role');
  const bPeriod = await service.open(...as(B), START);
  const aPeriod = await service.open(...as(A), START);
  await service.refreshStanding(...as(B));
  out.termNumbers = [bPeriod.snapshot.termNo, aPeriod.snapshot.termNo];

  const read = (scope) =>
    database.transaction(async (sql) => {
      const store = new BillingPeriodStore(sql, scope);
      return {
        periods: (await store.periods()).length,
        events: (await store.events()).length,
      };
    });
  out.reads = {
    control: await read(B),
    otherTenant: await read({ ...B, tenantId: tenantA }),
    otherSchool: await read({ ...B, schoolId: sibling }),
    otherSubscription: await read({ ...B, subscriptionId: A.subscriptionId }),
  };

  const before = await state();
  const calls = verifications;
  // A resolver that hands back a mixed-up scope must still be stopped in the database.
  const foreignSchool = { ...A, schoolId: B.schoolId };
  const foreignSubscription = { ...A, subscriptionId: B.subscriptionId };
  out.refusals = {
    open: await code(() => service.open(...as(foreignSchool), START)),
    tick: await code(() => service.tick(...as(foreignSchool))),
    standing: await code(() => service.refreshStanding(...as(foreignSchool))),
    early: await code(() =>
      service.openForTrialPayment(
        ...as({
          ...foreignSchool,
          firstStartsAt: TRIAL_END,
          trialEndsAt: TRIAL_END,
        }),
      ),
    ),
    subscription: await code(() =>
      service.open(...as(foreignSubscription), START),
    ),
    payForeignPeriod: await code(() =>
      service.verifiedPayment(...as(A), bPeriod.id, 'payment-b'),
    ),
    renewForeignSubscription: await code(() =>
      adapter.renew({
        ...bPeriod,
        snapshot: {
          ...bPeriod.snapshot,
          scope: { ...B, tenantId: tenantA },
        },
      }),
    ),
    foreignEvent: await code(() =>
      database.transaction((sql) =>
        new BillingPeriodStore(sql, A).event(bPeriod.id, 'paid', {
          provider: 'practice',
          merchantAccountId: 'merchant-1',
          providerRef: 'provider-foreign',
          evidenceRef: 'payment-foreign',
        }),
      ),
    ),
    foreignInsert: await code(() =>
      database.transaction((sql) =>
        new BillingPeriodStore(sql, A).insert({
          id: 'b0000000-0000-4000-8000-00000000000b',
          snapshot: {
            ...bPeriod.snapshot,
            startsAt: '2027-01-01T00:00:00.000Z',
            endsAt: '2027-02-01T00:00:00.000Z',
            learners: {
              ...bPeriod.snapshot.learners,
              cutoff: '2027-01-01T00:00:00.000Z',
            },
            invoiceNumber: 'PRACTICE-ONLY-foreign',
          },
        }),
      ),
    ),
  };
  out.wroteNothing = (await state()) === before;
  out.foreignVerifications = verifications - calls;

  // PBR-3: a second school of tenant A is billed on its own period.
  const S = { ...A, schoolId: sibling };
  const sPeriod = await service.open(...as(S), START);
  const intent = (
    await db.query(
      `SELECT i.effect_id FROM public.collection_intents i
       JOIN public.subscription_terms t ON t.id=i.term_id WHERE t.intent_id=$1`,
      [sPeriod.id],
    )
  ).rows[0];
  const charge = (scope, period) => ({
    ...scope,
    periodId: period.id,
    effectId: intent.effect_id,
    amountMinor: period.snapshot.amountMinor,
    currency: 'USD',
    evidenceRef: 'payment-s',
    provider: 'practice',
    merchantAccountId: 'merchant-1',
    providerRef: 'provider-s',
  });
  evidence = charge(S, sPeriod);
  await service.verifiedPayment(...as(S), sPeriod.id, 'payment-s');
  const aIntent = (
    await db.query(
      `SELECT i.effect_id FROM public.collection_intents i
       JOIN public.subscription_terms t ON t.id=i.term_id WHERE t.intent_id=$1`,
      [aPeriod.id],
    )
  ).rows[0];
  evidence = { ...charge(A, aPeriod), effectId: aIntent.effect_id };
  const reused = await code(() =>
    service.verifiedPayment(...as(A), aPeriod.id, 'payment-s'),
  );
  // The canonical chain query itself, run as written.
  const chainEnd = (scope, schoolId) =>
    database.transaction(async (sql) => {
      const end = await schoolChainEnd(
        {
          $queryRaw: async (strings, ...values) =>
            (
              await sql.query(
                strings.reduce((text, part, i) => `${text}$${i}${part}`),
                values,
              )
            ).rows,
        },
        {
          id: scope.subscriptionId,
          tenant_id: scope.tenantId,
          current_period_end: new Date('2000-01-01T00:00:00.000Z'),
        },
        schoolId,
      );
      return end && new Date(end).toISOString();
    });
  const paidFor = async (schoolId) =>
    (
      await db.query(
        `SELECT count(*)::int AS n FROM public.platform_billing_period_events WHERE school_id=$1 AND kind='paid'`,
        [schoolId],
      )
    ).rows[0].n;
  out.second = {
    startsAt: sPeriod.snapshot.startsAt,
    termNo: sPeriod.snapshot.termNo,
    paid: [await paidFor(sibling), await paidFor(A.schoolId)],
    reused,
    chains: {
      first: await chainEnd(A, A.schoolId),
      second: await chainEnd(A, sibling),
      unbilled: await chainEnd(A, uuid(9)),
      onlySchool: await chainEnd(B, B.schoolId),
    },
  };

  await db.exec('RESET ROLE');
  await db.query(
    `INSERT INTO public.billing_term_calendars(country,version,starts_at,ends_at,published_at,provenance) VALUES ('KE','terms-v1',$1,'2026-04-01T00:00:00Z','2025-12-01T00:00:00Z','owner-calendar-1')`,
    [START],
  );
  await db.exec('SET ROLE service_role');
  const calendar = (scope) =>
    code(() =>
      database.transaction((sql) =>
        new BillingPeriodStore(sql, scope).calendar(START, now),
      ),
    );
  out.calendars = {
    KE: await calendar({ ...A, country: 'KE' }),
    US: await calendar(A),
  };

  // Early payment through the real constraints, then the trial end.
  now = new Date('2026-01-10T12:00:00.000Z');
  const early = await service.openForTrialPayment(...as(C));
  evidence = {
    ...C,
    periodId: early.id,
    effectId: early.effectId,
    amountMinor: early.snapshot.amountMinor,
    currency: 'USD',
    evidenceRef: 'payment-c',
    provider: 'practice',
    merchantAccountId: 'merchant-1',
    providerRef: 'provider-c',
  };
  await service.verifiedPayment(...as(C), early.id, 'payment-c');
  await service.verifiedPayment(...as(C), early.id, 'payment-c');
  now = new Date(TRIAL_END);
  await service.tick(...as(C));
  const rows = await periodRows(db, tenantC);
  out.early = {
    periods: rows.length,
    startsAt: rows[0]?.snapshot.startsAt,
    countedAt: rows[0]?.snapshot.learners.countedAt,
    paid: (
      await db.query(
        `SELECT count(*)::int AS n FROM public.platform_billing_period_events WHERE tenant_id=$1 AND kind='paid'`,
        [tenantC],
      )
    ).rows[0].n,
  };
  console.log(`ISOLATION ${JSON.stringify(out)}`);
} finally {
  await db.close();
}
