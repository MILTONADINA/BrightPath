// Repair criteria that only the replayed migration chain can show. No application
// environment or hosted I/O. Prints one JSON object of observations; the jest
// file judges them.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const {
  insertPeriod,
} = require('./billing-runner.spec-helper.ts');
const { BillingPeriodService } = require('./billing-period.service.ts');
const { PgBillingDatabase } = require('./billing-database.ts');
const { PracticeInvoiceNumbers } = require('./billing-period.ports.ts');
const {
  SaasBillingLifecycleAdapter,
} = require('./saas-billing-lifecycle.adapter.ts');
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
const START = '2026-01-01T00:00:00.000Z';
const FEB = '2026-02-01T00:00:00.000Z';
let now = new Date(START);
const uuid = (n) =>
  `${String(n).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const scopes = new Map();
const database = new PgBillingDatabase({
  connect: async () => ({
    query: async (text, values = []) =>
      text === 'SELECT clock_timestamp() AS now'
        ? { rows: [{ now }] }
        : db.query(text, values),
    release: () => {},
  }),
});
const rows = async (text, values = []) => (await db.query(text, values)).rows;
const count = async (text, values = []) =>
  (await rows(`SELECT count(*)::int AS n FROM ${text}`, values))[0].n;
const code = async (work) => {
  try {
    await work();
    return 'resolved';
  } catch (error) {
    return String(error.code).startsWith('BILLING_')
      ? error.code
      : `database: ${error.message}`;
  }
};
async function school(n, over = {}) {
  const scope = {
    tenantId: uuid(n * 10 + 1),
    schoolId: uuid(n * 10 + 2),
    subscriptionId: uuid(n * 10 + 3),
    country: 'US',
    firstStartsAt: START,
    planVersion: 'all-modules-v1',
  };
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,$2,'school',$2,'US')`,
    [scope.tenantId, `repair-${n}`],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School','school')`,
      [scope.schoolId, scope.tenantId],
    );
    await tx.query(
      `INSERT INTO public.schools(tenant_id,organization_id,name,type,level) VALUES($1,$2,'School','k12','secondary')`,
      [scope.tenantId, scope.schoolId],
    );
  });
  await db.query(
    `INSERT INTO public.tenant_subscription(id,tenant_id,status,current_period_start,current_period_end,cancel_at_period_end)
     VALUES ($1,$2,'active','2025-12-01T00:00:00Z',$3,$4)`,
    [
      scope.subscriptionId,
      scope.tenantId,
      over.currentEnd ?? START,
      over.cancelAtPeriodEnd ?? false,
    ],
  );
  scopes.set(scope.subscriptionId, scope);
  return scope;
}
// Stand-ins for the canonical services: the same term and intent rows, the
// same convergence on an already settled intent.
const renewals = {
  renew: async (subscriptionId, dto) => {
    const { tenantId } = scopes.get(subscriptionId);
    const term = (
      await rows(
        `INSERT INTO public.subscription_terms(tenant_id,subscription_id,term_no,starts_at,ends_at,plan_version_id,price_version_id,currency,amount,status,source,intent_id,request_digest)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending_collection','renewal',$10,$11) RETURNING id`,
        [
          tenantId,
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
    )[0];
    const intent = (
      await rows(
        `INSERT INTO public.collection_intents(tenant_id,subscription_id,term_id,amount,currency,method,status,effect_id)
         VALUES ($1,$2,$3,$4,$5,'provider','pending',gen_random_uuid()) RETURNING id, effect_id`,
        [tenantId, subscriptionId, term.id, dto.amount, dto.currency],
      )
    )[0];
    return { term: { id: term.id }, collection_intent: intent };
  },
};
const collections = {
  reconcile: async (_subscriptionId, intentId, dto) => {
    const [intent] = await rows(
      'SELECT status FROM public.collection_intents WHERE id=$1',
      [intentId],
    );
    if (intent.status === 'failed') throw new Error('TRANSITION_REFUSED');
    await db.query(
      `UPDATE public.collection_intents SET status='settled',evidence_ref=$1,settled_amount=$2,provider_ref=$3
       WHERE id=$4 AND status<>'settled'`,
      [dto.evidence_ref, dto.settled_amount, dto.provider_ref, intentId],
    );
    return {};
  },
};
let resolved = null;
let evidence = null;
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
    at: async (country) => ({
      version: 'prices-v1',
      regionVersion: 'regions-v1',
      region: 'world',
      country,
      cadence: country === 'US' ? 'month' : 'term',
      currency: 'USD',
      rateMinor: '200',
      minimumMinor: '10000',
      effectiveAt: '2025-12-01T00:00:00.000Z',
      tax: { status: 'undetermined', rate: null },
    }),
  },
  new PracticeInvoiceNumbers(),
  new SaasBillingLifecycleAdapter(database, renewals, collections),
  { verify: async () => evidence },
  { apply: async () => {} },
);
const as = (scope) => {
  resolved = scope;
  return [scope.tenantId, scope.schoolId];
};
const intentOf = async (period) =>
  (
    await rows(
      `SELECT i.id, i.effect_id FROM public.collection_intents i
       JOIN public.subscription_terms t ON t.id=i.term_id WHERE t.intent_id=$1`,
      [period.id],
    )
  )[0];
async function pay(scope, period, providerRef) {
  evidence = {
    ...scope,
    periodId: period.id,
    effectId: (await intentOf(period)).effect_id,
    amountMinor: period.snapshot.amountMinor,
    currency: 'USD',
    evidenceRef: `evidence-${providerRef}`,
    provider: 'practice',
    merchantAccountId: 'merchant-1',
    providerRef,
  };
  return code(() =>
    service.verifiedPayment(...as(scope), period.id, `evidence-${providerRef}`),
  );
}
const paidEvents = (scope) =>
  count(
    `public.platform_billing_period_events WHERE tenant_id=$1 AND kind='paid'`,
    [scope.tenantId],
  );
const fail = (id) =>
  code(() =>
    db.query(
      `UPDATE public.collection_intents SET status='failed' WHERE id=$1`,
      [id],
    ),
  );
const serviceRole = () => db.exec('SET ROLE service_role');
const superuser = () => db.exec('RESET ROLE');
async function opened(scope) {
  await serviceRole();
  const period = await service.open(...as(scope), START);
  await superuser();
  return period;
}

try {
  // F3, F2, F14: one paid school.
  const A = await school(1);
  const first = await opened(A);
  const intent = await intentOf(first);
  out.declined = await fail(intent.id);
  const other = (
    await rows(
      `INSERT INTO public.subscription_terms(tenant_id,subscription_id,term_no,starts_at,ends_at,plan_version_id,price_version_id,currency,amount,status,source,intent_id,request_digest)
       VALUES ($1,$2,9,'2027-01-01','2027-02-01','p','q','USD',1,'pending_collection','renewal',gen_random_uuid(),$3) RETURNING id`,
      [A.tenantId, A.subscriptionId, '0'.repeat(64)],
    )
  )[0];
  const unbilled = (
    await rows(
      `INSERT INTO public.collection_intents(tenant_id,subscription_id,term_id,amount,currency,method,status,effect_id)
       VALUES ($1,$2,$3,1,'USD','provider','pending',gen_random_uuid()) RETURNING id`,
      [A.tenantId, A.subscriptionId, other.id],
    )
  )[0];
  out.declinedUnbilled = await fail(unbilled.id);
  await db.query('DELETE FROM public.collection_intents WHERE id=$1', [
    unbilled.id,
  ]);
  await db.query('DELETE FROM public.subscription_terms WHERE id=$1', [
    other.id,
  ]);
  await serviceRole();
  out.paidAfterDecline = await pay(A, first, 'prov-1');
  out.secondCharge = await pay(A, first, 'prov-2');
  out.secondChargeAgain = await pay(A, first, 'prov-2');
  out.excess = await rows(
    `SELECT provider_ref, evidence_ref, amount_minor::text AS amount_minor, currency
     FROM public.platform_billing_excess_charges WHERE tenant_id=$1`,
    [A.tenantId],
  ).catch((error) => error.message);
  out.excessUpdate = await code(() =>
    db.exec(
      `UPDATE public.platform_billing_excess_charges SET provider_ref='x'`,
    ),
  );
  out.excessDelete = await code(() =>
    db.exec('DELETE FROM public.platform_billing_excess_charges'),
  );
  await superuser();
  out.excessOwnerUpdate = await code(() =>
    db.exec(
      `UPDATE public.platform_billing_excess_charges SET provider_ref='x'`,
    ),
  );
  out.excessSecurity = await rows(
    `SELECT c.relrowsecurity AS rls,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated
     FROM pg_class c WHERE c.relname='platform_billing_excess_charges'`,
  );
  now = new Date(FEB);
  await serviceRole();
  const second = await service.open(...as(A), FEB);
  out.reusedRef = await pay(A, second, 'prov-1');
  out.reusedRefByHand = await code(() =>
    db.query(
      `INSERT INTO public.platform_billing_period_events(tenant_id,school_id,period_id,kind,provider,merchant_account_id,provider_ref,evidence_ref)
       VALUES ($1,$2,$3,'paid','practice','merchant-1','prov-1','e')`,
      [A.tenantId, A.schoolId, second.id],
    ),
  );
  out.paidA = await paidEvents(A);

  // F12: direct SQL as service_role.
  const insert = (starts, ends, change) => {
    const snapshot = structuredClone(first.snapshot);
    snapshot.startsAt = starts;
    snapshot.endsAt = ends;
    snapshot.learners.cutoff = starts;
    snapshot.invoiceNumber = `PRACTICE-ONLY-${starts}-${Math.random()}`;
    change(snapshot);
    // Text where a number belongs is bound as it is, so the database judges it.
    return code(() => insertPeriod(db, A, snapshot));
  };
  // A window of its own for each probe, so only the named fault can refuse it.
  let year = 2030;
  const probe = (change) => {
    year += 1;
    return insert(
      `${year}-01-01T00:00:00.000Z`,
      `${year}-02-01T00:00:00.000Z`,
      change,
    );
  };
  const minimum = (s) => {
    s.amountMinor = s.price.minimumMinor;
  };
  out.inserts = {
    overlap: await insert(
      '2026-01-01T00:00:00.001Z',
      '2026-02-01T00:00:00.000Z',
      () => {},
    ),
    nullCount: await probe((s) => {
      s.learners.count = null;
      minimum(s);
    }),
    textCount: await probe((s) => {
      s.learners.count = 'fifty-one';
    }),
    nullRate: await probe((s) => {
      s.price.rateMinor = null;
      minimum(s);
    }),
    nullMinimum: await probe((s) => {
      s.price.minimumMinor = null;
    }),
    nullCutoff: await probe((s) => {
      s.learners.cutoff = null;
    }),
    nullCountSource: await probe((s) => {
      s.learners.sourceVersion = null;
    }),
    nullCountEvidence: await probe((s) => {
      s.learners.evidenceRef = null;
    }),
    nullPriceVersion: await probe((s) => {
      s.price.version = null;
    }),
    nullRegionVersion: await probe((s) => {
      s.price.regionVersion = null;
    }),
    nullRegion: await probe((s) => {
      s.price.region = null;
    }),
    control: await probe(() => {}),
  };
  await service.refreshStanding(...as(A));
  await service.refreshStanding(...as(A));
  const revise = (value) =>
    code(() =>
      db.query(
        'UPDATE public.platform_billing_standing_revisions SET revision=$1 WHERE tenant_id=$2',
        [value, A.tenantId],
      ),
    );
  out.revision = {
    reset: await revise(1),
    advance: await revise(1000),
  };
  await superuser();

  // F7: the school leaves operation after its invoice.
  now = new Date(START);
  for (const [n, key, change] of [
    [2, 'deactivated', 'is_active=false'],
    [3, 'archived', 'archived_at=now()'],
  ]) {
    const scope = await school(n);
    const period = await opened(scope);
    await db.query(`UPDATE public.organizations SET ${change} WHERE id=$1`, [
      scope.schoolId,
    ]);
    await serviceRole();
    out[key] = {
      pay: await pay(scope, period, `prov-${key}`),
      paid: await paidEvents(scope),
      // F11: no new period is opened for such a school.
      open: await code(() => service.open(...as(scope), START)),
      tick: await code(() => service.tick(...as(scope))),
    };
    await superuser();
  }

  // F5: canonical renewal would refuse the term.
  const refused = async (n, over) => {
    const scope = await school(n, over);
    await serviceRole();
    const result = {
      open: await code(() => service.open(...as(scope), START)),
      periods: await count(
        'public.platform_billing_periods WHERE tenant_id=$1',
        [scope.tenantId],
      ),
    };
    await superuser();
    return result;
  };
  out.cancelled = await refused(4, { cancelAtPeriodEnd: true });
  out.gap = await refused(5, { currentEnd: '2026-01-02T00:00:00Z' });

  // R-AC12: an operator settles the billed intent by hand, with no provider
  // reference, before the verified charge arrives.
  const H = await school(8);
  const hand = await opened(H);
  const handIntent = await intentOf(hand);
  await serviceRole();
  // Canonical collection that answers without settling anything.
  out.unsettled = await code(() =>
    new SaasBillingLifecycleAdapter(database, renewals, {
      reconcile: async () => ({}),
    }).reconcile(
      hand,
      {
        termId: '',
        intentId: handIntent.id,
        effectId: handIntent.effect_id,
      },
      {
        ...H,
        periodId: hand.id,
        effectId: handIntent.effect_id,
        amountMinor: hand.snapshot.amountMinor,
        currency: 'USD',
        evidenceRef: 'evidence-unsettled',
        provider: 'practice',
        merchantAccountId: 'merchant-1',
        providerRef: 'prov-unsettled',
      },
    ),
  );
  await superuser();
  await db.query(
    `UPDATE public.collection_intents SET status='settled',evidence_ref='operator-1',settled_amount=102
     WHERE id=$1`,
    [handIntent.id],
  );
  await serviceRole();
  out.handPaid = await pay(H, hand, 'prov-hand');
  out.handSecond = await pay(H, hand, 'prov-other');
  await superuser();
  out.handEvents = (
    await rows(
      `SELECT evidence_ref AS "evidenceRef", provider, merchant_account_id AS "merchantAccountId",
         provider_ref AS "providerRef", canonical_ref AS "canonicalRef"
       FROM public.platform_billing_period_events
       WHERE tenant_id=$1 AND kind='paid'`,
      [H.tenantId],
    )
  ).map((row) =>
    Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)),
  );
  out.handExcess = (
    await rows(
      `SELECT provider_ref FROM public.platform_billing_excess_charges WHERE tenant_id=$1`,
      [H.tenantId],
    )
  ).map((row) => row.provider_ref);

  // F11: SQL predicates no other test reaches.
  const E = await school(6);
  const group = uuid(999);
  await db.query(
    `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Group','group')`,
    [group, E.tenantId],
  );
  const K = { ...(await school(7)), country: 'KE' };
  await db.query(
    `INSERT INTO public.billing_term_calendars(country,version,starts_at,ends_at,published_at,provenance)
     VALUES ('KE','terms-v1',$1,'2026-04-01T00:00:00Z','2026-06-01T00:00:00Z','owner-calendar-1')`,
    [START],
  );
  await serviceRole();
  out.notASchool = await code(() =>
    service.open(...as({ ...E, schoolId: group }), START),
  );
  out.unpublishedCalendar = await code(() => service.open(...as(K), START));
  console.log(`REPAIR ${JSON.stringify(out)}`);
} finally {
  await db.close();
}
