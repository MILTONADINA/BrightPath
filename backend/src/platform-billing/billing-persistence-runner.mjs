// Cross-repository proof only: caller supplies paths; no application environment or hosted I/O.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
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
const { db, files, failures } = await replayChain(input.migrations);
try {
  assert.deepEqual(failures, []);
  console.log(
    `PERSISTENCE chain: ${files.length} migrations replayed; 0 failures`,
  );
  const scope = {
    tenantId: '11111111-1111-4111-8111-111111111111',
    schoolId: '22222222-2222-4222-8222-222222222222',
    subscriptionId: '33333333-3333-4333-8333-333333333333',
    country: 'US',
    firstStartsAt: '2026-01-01T00:00:00.000Z',
    planVersion: 'all-modules-v1',
  };
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'Billing fixture','school','billing-fixture','US')`,
    [scope.tenantId],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Billing school','school')`,
      [scope.schoolId, scope.tenantId],
    );
    await tx.query(
      `INSERT INTO public.schools(tenant_id,organization_id,name,type,level) VALUES($1,$2,'Billing school','k12','secondary')`,
      [scope.tenantId, scope.schoolId],
    );
  });
  await db.query(
    `INSERT INTO public.tenant_subscription(id,tenant_id,status,current_period_start,current_period_end) VALUES ($1,$2,'active','2025-12-01T00:00:00Z','2026-01-01T00:00:00Z')`,
    [scope.subscriptionId, scope.tenantId],
  );
  let now = new Date(scope.firstStartsAt);
  const database = new PgBillingDatabase({
    connect: async () => ({
      query: async (text, values = []) =>
        text === 'SELECT clock_timestamp() AS now'
          ? { rows: [{ now }] }
          : db.query(text, values),
      release: () => {},
    }),
  });
  let learnerCount = 51;
  let version = 'prices-v1';
  let rate = '200';
  const price = {
    at: async () => ({
      version,
      regionVersion: 'regions-v1',
      region: 'world',
      country: scope.country,
      cadence: scope.country === 'US' ? 'month' : 'term',
      currency: scope.country === 'KE' ? 'KES' : 'USD',
      rateMinor: rate,
      minimumMinor: '10000',
      effectiveAt: '2025-12-01T00:00:00.000Z',
      tax: { status: 'undetermined', rate: null },
    }),
  };
  const received = [];
  // Transport stub for the already-existing feature-93 services: assert all wire
  // fields, then perform their term/intent writes in the replayed database.
  const renewals = {
    renew: async (subscriptionId, dto, actor) => {
      received.push({ subscriptionId, dto, actor });
      assert.equal(subscriptionId, scope.subscriptionId);
      assert.equal(dto.plan_version_id, 'all-modules-v1');
      assert.equal(dto.method, 'provider');
      const existing = await db.query(
        'SELECT id FROM public.subscription_terms WHERE tenant_id=$1 AND intent_id=$2',
        [scope.tenantId, dto.intent_id],
      );
      let termId = existing.rows[0]?.id;
      if (!termId) {
        termId = (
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
        ).rows[0].id;
        await db.query(
          `INSERT INTO public.collection_intents(tenant_id,subscription_id,term_id,amount,currency,method,status,effect_id)
        VALUES ($1,$2,$3,$4,$5,'provider','pending',gen_random_uuid())`,
          [scope.tenantId, subscriptionId, termId, dto.amount, dto.currency],
        );
      }
      const intent = (
        await db.query(
          'SELECT id,effect_id FROM public.collection_intents WHERE tenant_id=$1 AND term_id=$2',
          [scope.tenantId, termId],
        )
      ).rows[0];
      return { term: { id: termId }, collection_intent: intent };
    },
  };
  const collections = {
    reconcile: async (subscriptionId, intentId, dto) => {
      received.push({ subscriptionId, intentId, dto });
      assert.equal(dto.outcome, 'settled');
      await db.query(
        `UPDATE public.collection_intents SET status='settled',evidence_ref=$1,settled_amount=$2,provider_ref=$6 WHERE tenant_id=$3 AND id=$4 AND effect_id=$5`,
        [
          dto.evidence_ref,
          dto.settled_amount,
          scope.tenantId,
          intentId,
          dto.effect_id,
          dto.provider_ref,
        ],
      );
      return { converged: false };
    },
  };
  const lifecycle = new SaasBillingLifecycleAdapter(
    database,
    renewals,
    collections,
  );
  let evidence = null;
  let standing = null;
  const service = new BillingPeriodService(
    'practice',
    database,
    { resolve: async () => scope },
    {
      count: async (_s, cutoff) => ({
        count: learnerCount,
        cutoff,
        sourceVersion: 'enrolment-v1',
        evidenceRef: 'count-1',
      }),
    },
    price,
    new PracticeInvoiceNumbers(),
    lifecycle,
    { verify: async () => evidence },
    {
      apply: async (projection) => {
        if (!standing || standing.revision < projection.revision)
          standing = projection;
      },
    },
  );
  await db.exec('SET ROLE service_role');
  const first = await service.open(
    scope.tenantId,
    scope.schoolId,
    scope.firstStartsAt,
  );
  learnerCount = 90;
  version = 'prices-v2';
  rate = '300';
  assert.deepEqual(
    await service.open(scope.tenantId, scope.schoolId, scope.firstStartsAt),
    first,
  );
  assert.equal(received[0].dto.amount, '102.00');
  now = new Date('2026-01-14T23:59:59.999Z');
  await service.refreshStanding(scope.tenantId, scope.schoolId);
  assert.equal(standing.standing, 'full');
  now = new Date('2026-01-15T00:00:00.000Z');
  await service.refreshStanding(scope.tenantId, scope.schoolId);
  assert.equal(standing.standing, 'read_only');
  const intent = (
    await db.query(
      'SELECT effect_id FROM public.collection_intents WHERE tenant_id=$1',
      [scope.tenantId],
    )
  ).rows[0];
  evidence = {
    ...scope,
    periodId: first.id,
    effectId: intent.effect_id,
    amountMinor: first.snapshot.amountMinor,
    currency: 'USD',
    evidenceRef: 'payment-1',
    providerRef: 'provider-1',
  };
  await service.verifiedPayment(
    scope.tenantId,
    scope.schoolId,
    first.id,
    'payment-1',
  );
  await service.verifiedPayment(
    scope.tenantId,
    scope.schoolId,
    first.id,
    'payment-1',
  );
  assert.equal(standing.standing, 'full');
  now = new Date(first.snapshot.endsAt);
  await service.tick(scope.tenantId, scope.schoolId);
  const rows = (
    await db.query(
      'SELECT id,snapshot FROM public.platform_billing_periods WHERE tenant_id=$1 ORDER BY starts_at',
      [scope.tenantId],
    )
  ).rows;
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], first);
  assert.equal(rows[1].snapshot.amountMinor, '27000');
  assert.equal(received[3].dto.amount, '270.00');
  assert.equal(
    (
      await db.query(
        "SELECT count(*)::int AS n FROM public.platform_billing_period_events WHERE kind='paid'",
      )
    ).rows[0].n,
    1,
  );
  console.log(
    'PERSISTENCE writes: frozen invoices, next-period count/price, day-14 standing and duplicate payment PASS',
  );
  await assert.rejects(
    db.exec('DELETE FROM public.platform_billing_standing_revisions'),
    /permission denied/,
  );
  await db.exec('RESET ROLE');
  if (input.mutation === 'immutable')
    await db.exec(
      'ALTER TABLE public.platform_billing_periods DISABLE TRIGGER billing_period_no_mutation',
    );
  await assert.rejects(
    db.query(
      "UPDATE public.platform_billing_periods SET snapshot=jsonb_set(snapshot,'{price,version}','\"changed\"') WHERE id=$1",
      [first.id],
    ),
    /BILLING_IMMUTABLE/,
  );
  await assert.rejects(
    db.query('DELETE FROM public.platform_billing_periods WHERE id=$1', [
      first.id,
    ]),
    /BILLING_IMMUTABLE/,
  );
  await assert.rejects(
    db.exec('TRUNCATE public.platform_billing_period_events'),
    /BILLING_IMMUTABLE/,
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.platform_billing_periods SELECT gen_random_uuid(),tenant_id,school_id,subscription_id,starts_at,ends_at,snapshot FROM public.platform_billing_periods WHERE id=$1`,
      [first.id],
    ),
    /duplicate key/,
  );
  const invalid = structuredClone(first.snapshot);
  invalid.scope.schoolId = '44444444-4444-4444-8444-444444444444';
  invalid.startsAt = '2027-01-01T00:00:00.000Z';
  invalid.endsAt = '2027-02-01T00:00:00.000Z';
  invalid.learners.cutoff = invalid.startsAt;
  invalid.invoiceNumber = 'PRACTICE-ONLY-invalid-scope';
  await assert.rejects(
    db.query(
      `INSERT INTO public.platform_billing_periods(id,tenant_id,school_id,subscription_id,starts_at,ends_at,snapshot)
    VALUES(gen_random_uuid(),$1,$2,$3,$5,$6,$4)`,
      [
        scope.tenantId,
        invalid.scope.schoolId,
        scope.subscriptionId,
        invalid,
        invalid.startsAt,
        invalid.endsAt,
      ],
    ),
    /foreign key constraint/,
  );
  const calendars = (
    await db.query(
      'SELECT count(*)::int AS n FROM public.billing_term_calendars',
    )
  ).rows[0].n;
  assert.equal(calendars, 0);
  await db.query(
    `INSERT INTO public.billing_term_calendars(tenant_id,country,version,starts_at,ends_at,provenance) VALUES ($1,'KE','terms-v1','2026-01-01T00:00:00Z','2026-04-01T00:00:00Z','owner-calendar-1')`,
    [scope.tenantId],
  );
  await assert.rejects(
    db.exec("UPDATE public.billing_term_calendars SET version='changed'"),
    /BILLING_IMMUTABLE/,
  );
  // Disposable database only: proves the browser refusal below depends on the revoke.
  if (input.mutation === 'browser_grant')
    await db.exec(
      'GRANT SELECT ON public.platform_billing_periods TO authenticated',
    );
  await db.exec('SET ROLE authenticated');
  await assert.rejects(
    db.query('SELECT * FROM public.platform_billing_periods'),
    /permission denied/,
  );
  await assert.rejects(
    db.exec(
      "INSERT INTO public.billing_term_calendars(tenant_id,country,version,starts_at,ends_at,provenance) VALUES('11111111-1111-4111-8111-111111111111','KE','no','2026-01-01T00:00:00Z','2026-04-01T00:00:00Z','no')",
    ),
    /permission denied/,
  );
  await db.exec('RESET ROLE');
  // The schema-level denial above would also hide a table grant, so read the grants.
  const browserGrants = (
    await db.query(
      `SELECT r.role, t.name, p.privilege
       FROM unnest(ARRAY['anon','authenticated']) AS r(role),
            unnest($1::text[]) AS t(name),
            unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) AS p(privilege)
       WHERE has_table_privilege(r.role, 'public.' || t.name, p.privilege)`,
      [
        [
          'billing_term_calendars',
          'platform_billing_accounts',
          'platform_billing_periods',
          'platform_billing_period_events',
          'platform_billing_standing_revisions',
        ],
      ],
    )
  ).rows;
  assert.deepEqual(browserGrants, []);
  const security = (
    await db.query(
      'SELECT relname,relrowsecurity FROM pg_class WHERE relname=ANY($1)',
      [
        [
          'billing_term_calendars',
          'platform_billing_accounts',
          'platform_billing_periods',
          'platform_billing_period_events',
          'platform_billing_standing_revisions',
        ],
      ],
    )
  ).rows;
  assert.equal(security.length, 5);
  assert.ok(security.every((row) => row.relrowsecurity));
  console.log(
    'PERSISTENCE isolation: immutable history, invoice uniqueness, scoped FKs, empty calendars and browser refusal PASS',
  );
  console.log('PERSISTENCE RESULT: PASS');
} finally {
  await db.close();
}
