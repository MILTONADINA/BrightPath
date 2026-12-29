// Provisional money rules (feature 93 PBR-1, PBR-2) on the replayed migration
// chain. No application environment or hosted I/O. Prints one JSON object of
// observations; the jest file judges them.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const { BillingPeriodStore } = require('./billing-period.store.ts');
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
const TERM_START = '2026-01-05T00:00:00.000Z';
const TERM_END = '2026-04-06T00:00:00.000Z';
const TRIAL_END = '2026-02-16T00:00:00.000Z';
let now = new Date('2026-02-01T00:00:00.000Z');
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
// Each tenant's own calendar. Neither of the other two rows may price a Kenyan
// term (PBR-1): each is newer than the first and contains the trial end, one is
// another country's and one is not yet published.
async function publishCalendars(tenantId) {
  await db.query(
    `INSERT INTO public.billing_term_calendars(tenant_id,country,version,starts_at,ends_at,published_at,provenance)
     VALUES ($1,'KE','terms-v1',$2,$3,'2025-12-01T00:00:00Z','owner-calendar-1'),
            ($1,'NG','terms-ng','2026-01-01T00:00:00Z','2026-05-01T00:00:00Z','2026-01-01T00:00:00Z','owner-calendar-ng'),
            ($1,'KE','terms-v2','2026-01-01T00:00:00Z','2026-06-01T00:00:00Z','2027-01-01T00:00:00Z','owner-calendar-2')`,
    [tenantId, TERM_START, TERM_END],
  );
}
async function school(n, { calendar = true } = {}) {
  const scope = {
    tenantId: uuid(n * 10 + 1),
    schoolId: uuid(n * 10 + 2),
    subscriptionId: uuid(n * 10 + 3),
    country: 'KE',
    firstStartsAt: TRIAL_END,
    trialEndsAt: TRIAL_END,
    planVersion: 'all-modules-v1',
  };
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,$2,'school',$2,'KE')`,
    [scope.tenantId, `rules-${n}`],
  );
  if (calendar) await publishCalendars(scope.tenantId);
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
    `INSERT INTO public.tenant_subscription(id,tenant_id,status,current_period_start,current_period_end)
     VALUES ($1,$2,'active','2026-01-01T00:00:00Z',$3)`,
    [scope.subscriptionId, scope.tenantId, TRIAL_END],
  );
  scopes.set(scope.subscriptionId, scope);
  return scope;
}
// Stand-ins for the canonical services: the same term and intent rows.
const renewals = {
  renew: async (subscriptionId, dto) => {
    const { tenantId } = scopes.get(subscriptionId);
    const found = await rows(
      `SELECT t.id AS term_id, i.id, i.effect_id FROM public.subscription_terms t
       JOIN public.collection_intents i ON i.term_id=t.id WHERE t.intent_id=$1`,
      [dto.intent_id],
    );
    if (found[0])
      return { term: { id: found[0].term_id }, collection_intent: found[0] };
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
let learners = 100;
const service = new BillingPeriodService(
  'practice',
  database,
  { resolve: async () => resolved },
  {
    count: async (_s, cutoff) => ({
      count: learners,
      cutoff,
      sourceVersion: 'enrolment-v1',
      evidenceRef: 'count-1',
    }),
  },
  {
    at: async (country) => ({
      version: 'prices-v1',
      regionVersion: 'regions-v1',
      region: 'kenya',
      country,
      cadence: 'term',
      currency: 'KES',
      rateMinor: '10000',
      minimumMinor: '750000',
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
const periodsOf = (scope) =>
  rows(
    'SELECT id, snapshot FROM public.platform_billing_periods WHERE tenant_id=$1 ORDER BY starts_at',
    [scope.tenantId],
  );
const serviceRole = () => db.exec('SET ROLE service_role');
const superuser = () => db.exec('RESET ROLE');

try {
  // PBR-2: quote, then pay it, through the real constraints.
  const A = await school(1);
  // PBR-6: a tenant with no calendar of its own, and a third tenant whose newer
  // published calendar contains the trial end.
  const G = await school(91, { calendar: false });
  const F = await school(90, { calendar: false });
  await db.query(
    `INSERT INTO public.billing_term_calendars(tenant_id,country,version,starts_at,ends_at,published_at,provenance)
     VALUES ($1,'KE','terms-foreign','2026-01-05T00:00:00Z','2026-05-01T00:00:00Z','2026-01-15T00:00:00Z','owner-calendar-f')`,
    [F.tenantId],
  );
  const reading = (scope, read) =>
    code(() =>
      database.transaction((sql) => read(new BillingPeriodStore(sql, scope))),
    );
  out.foreignCalendar = {
    containing: await reading(G, (s) => s.termContaining(TRIAL_END, now)),
    exact: await reading(G, (s) => s.calendar('2026-01-05T00:00:00.000Z', now)),
  };
  await serviceRole();
  let quote = null;
  out.prepare = await code(async () => {
    quote = await service.openForTrialPayment(...as(A));
  });
  out.quoteCalendar = quote?.snapshot.calendarVersion;
  out.periodsAfterPrepare = (await periodsOf(A)).length;
  learners = 500;
  evidence = {
    ...A,
    periodId: quote?.id,
    effectId: quote?.effectId,
    amountMinor: quote?.snapshot.amountMinor,
    currency: 'KES',
    evidenceRef: 'evidence-a',
    providerRef: 'prov-a',
  };
  out.pay = await code(async () => {
    await service.verifiedPayment(...as(A), quote.id, 'evidence-a');
    await service.verifiedPayment(...as(A), quote.id, 'evidence-a');
  });
  out.paidPeriods = (await periodsOf(A)).map((p) => ({
    isQuote: p.id === quote?.id,
    amountMinor: p.snapshot.amountMinor,
    learners: p.snapshot.learners.count,
  }));
  await superuser();
  out.paidEvents = (
    await rows(
      `SELECT count(*)::int AS n FROM public.platform_billing_period_events WHERE tenant_id=$1 AND kind='paid'`,
      [A.tenantId],
    )
  )[0].n;

  // Another tenant's school sees none of A's quote, and cannot use its charge.
  const D = await school(3);
  now = new Date('2026-02-01T00:00:00.000Z');
  await serviceRole();
  out.foreignQuote = await code(() =>
    service.verifiedPayment(...as(D), quote.id, 'evidence-a'),
  );
  const own = await service.openForTrialPayment(...as(D));
  evidence = {
    ...D,
    periodId: own.id,
    effectId: own.effectId,
    amountMinor: own.snapshot.amountMinor,
    currency: 'KES',
    evidenceRef: 'evidence-d',
    providerRef: 'prov-a',
  };
  out.foreignCharge = await code(() =>
    service.verifiedPayment(...as(D), own.id, 'evidence-d'),
  );
  out.foreignPeriods = (await periodsOf(D)).length;
  await superuser();

  // The quote evidence tables: immutable, scoped, closed to browsers.
  const tables = ['platform_billing_quotes', 'platform_billing_quote_charges'];
  out.security = await rows(
    `SELECT c.relname AS name, c.relrowsecurity AS rls,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS authenticated,
       has_table_privilege('service_role', c.oid, 'UPDATE') AS service_update,
       has_table_privilege('service_role', c.oid, 'DELETE') AS service_delete
     FROM pg_class c WHERE c.relname = ANY($1) ORDER BY c.relname`,
    [tables],
  );
  out.immutable = [];
  for (const table of tables) {
    out.immutable.push(
      await code(() =>
        db.exec(`UPDATE public.${table} SET tenant_id=tenant_id`),
      ),
      await code(() => db.exec(`DELETE FROM public.${table}`)),
    );
  }
  // The quotes table is a foreign key target, so only the charges can be
  // truncated at all: their trigger is what refuses it.
  out.immutable.push(
    await code(() =>
      db.exec('TRUNCATE public.platform_billing_quote_charges'),
    ),
  );
  out.foreignRow = await code(() =>
    db.query(
      `INSERT INTO public.platform_billing_quote_charges(tenant_id,school_id,quote_id,provider_ref,evidence_ref,amount_minor,currency)
       VALUES ($1,$2,$3,'prov-x','e',1,'KES')`,
      [uuid(77), A.schoolId, quote?.id],
    ),
  );

  // The one replaced check, and no other, left the periods table.
  out.periodChecks = (
    await rows(
      `SELECT conname FROM pg_constraint
       WHERE conrelid='public.platform_billing_periods'::regclass AND contype='c'
       ORDER BY conname COLLATE "C"`,
    )
  ).map((row) => row.conname.replace('platform_billing_periods_', ''));

  // PBR-1: the database accepts only an amount that follows from the day counts.
  learners = 100;
  const B = await school(2);
  now = new Date(TRIAL_END);
  await serviceRole();
  out.proRata = await code(() => service.tick(...as(B)));
  const first = (await periodsOf(B))[0];
  out.stored = first && {
    amountMinor: first.snapshot.amountMinor,
    proration: first.snapshot.proration,
  };
  let year = 2030;
  const probe = async (change) => {
    year += 1;
    const C = await school(year);
    const snapshot = structuredClone(first?.snapshot ?? {});
    Object.assign(snapshot, {
      scope: { ...C },
      invoiceNumber: `PRACTICE-ONLY-${year}`,
    });
    change(snapshot);
    await db.query(
      'INSERT INTO public.platform_billing_accounts(tenant_id,school_id,subscription_id) VALUES ($1,$2,$3)',
      [C.tenantId, C.schoolId, C.subscriptionId],
    );
    return code(() =>
      db.query(
        `INSERT INTO public.platform_billing_periods(id,tenant_id,school_id,subscription_id,starts_at,ends_at,snapshot)
         VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6::jsonb)`,
        [
          C.tenantId,
          C.schoolId,
          C.subscriptionId,
          snapshot.startsAt,
          snapshot.endsAt,
          JSON.stringify(snapshot),
        ],
      ),
    );
  };
  const probes = {
    control: () => {},
    cheaper: (s) => {
      s.amountMinor = '538461';
    },
    wholeTermWithProration: (s) => {
      s.amountMinor = '1000000';
    },
    proRataWithoutProration: (s) => {
      delete s.proration;
    },
    fewerDays: (s) => {
      s.proration.billedDays = 48;
      s.amountMinor = '527473';
    },
    longerTerm: (s) => {
      s.proration.termDays = 92;
      s.amountMinor = '532609';
    },
    wrongTermAmount: (s) => {
      // consistent with its own formula: only the term amount is wrong
      s.proration.termAmountMinor = '900000';
      s.amountMinor = '484615';
    },
    monthly: (s) => {
      s.price.cadence = 'month';
    },
    noTrial: (s) => {
      delete s.scope.trialEndsAt;
    },
    nullTermStart: (s) => {
      s.proration.termStartsAt = null;
    },
    nullDays: (s) => {
      s.proration.billedDays = null;
    },
    termStartsLater: (s) => {
      s.proration.termStartsAt = s.startsAt;
      s.proration.termDays = 49;
      s.amountMinor = '1000000';
    },
  };
  await superuser();
  out.probes = {};
  // With no pro-rata period stored there is nothing to vary.
  for (const [name, change] of first ? Object.entries(probes) : [])
    out.probes[name] = await probe(change);
  console.log(`RULES ${JSON.stringify(out)}`);
} finally {
  await db.close();
}
