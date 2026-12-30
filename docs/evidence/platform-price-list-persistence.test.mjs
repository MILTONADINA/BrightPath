// Host-only whole-chain proof; intentionally not a backend-only Jest spec.
import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
  replayChain,
  expectedColumns,
  actualColumns,
  compare,
} from '../../scripts/lib/pglite-whole-chain-replay.mjs';
import { readFileSync } from 'node:fs';
import { insertVersion, typedColumns } from './platform-price-list-typed-fixtures.mjs';
import serviceModule from '../../backend/src/platform-pricing/platform-pricing.service.ts';
import adapterModule from '../../backend/src/platform-pricing/postgres-pricing.adapter.ts';

const { PlatformPricingService } = serviceModule;
const { PostgresPricingAdapter } = adapterModule;
const start = new Date('2027-01-01T00:00:00Z');
const end = new Date('2027-05-01T00:00:00Z');
const tables = [
  'platform_price_list_versions',
  'platform_region_map_versions',
  'platform_trial_term_versions',
  'platform_pricing_publications',
  'platform_accepted_quotes',
];
let db, publicData, scope, otherScope, leafScope, siblingScope;
const queryDocument = async (sql, values = []) => (await db.query(sql, values)).rows[0].document;
const quote = (country, count, at = start) =>
  queryDocument('SELECT public.platform_pricing_quote($1,$2::numeric,$3) AS document', [
    country,
    count,
    at,
  ]);
const publish = (kind, payload, at = new Date('2099-01-01T00:00:00Z')) =>
  queryDocument('SELECT public.platform_pricing_publish($1,$2,$3::jsonb,$4) AS document', [
    kind,
    at,
    JSON.stringify(payload),
    'operator-1',
  ]);
const versionTables = {
  price_list: 'platform_price_list_versions',
  region_map: 'platform_region_map_versions',
  trial_terms: 'platform_trial_term_versions',
};
const drafter = randomUUID();
const approver = randomUUID();
// FR-033: only approved versions are read. The approval rows are written
// directly (superuser) because these versions already have an effective time.
async function approveVersion(kind, versionId) {
  const { rows } = await db.query(
    `SELECT public.platform_pricing_payload(v) AS payload FROM public.${versionTables[kind]} v
     WHERE id = $1`,
    [versionId]
  );
  const columns = Object.keys(typedColumns(kind, rows[0].payload)).join(',');
  const draft = await db.query(
    `INSERT INTO public.platform_price_drafts(kind,effective_at,${columns},drafted_by,intent_id)
     SELECT $1::text, effective_at, ${columns}, $2::uuid, $3::text FROM public.${versionTables[kind]}
     WHERE id = $4 RETURNING id`,
    [kind, drafter, randomUUID(), versionId]
  );
  await db.query(
    `INSERT INTO public.platform_price_approvals(draft_id,drafted_by,approved_by,intent_id,kind,version_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [draft.rows[0].id, drafter, approver, randomUUID(), kind, versionId]
  );
}
// An approved version whose effective time has passed: the state two operators
// leave once it takes effect.
async function inForceVersion(kind, payload, effective) {
  const version = await insertVersion(
    db,
    versionTables[kind],
    kind,
    payload,
    effective,
    'fixture'
  );
  await approveVersion(kind, version.id);
  return version;
}
async function isolated(run) {
  await db.exec('BEGIN');
  try {
    await run();
  } finally {
    await db.exec('ROLLBACK');
  }
}
async function fixture() {
  const tenantId = randomUUID(),
    organizationId = randomUUID();
  await db.query(
    "INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'Pricing test','school',$1::uuid::text,'KE')",
    [tenantId]
  );
  const schoolId = await db.transaction(async (tx) => {
    await tx.query(
      "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Pricing school','school')",
      [organizationId, tenantId]
    );
    return (
      await tx.query(
        "INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,'Pricing school') RETURNING id",
        [tenantId, organizationId]
      )
    ).rows[0].id;
  });
  return {
    tenantId,
    schoolId,
    country: 'KE',
    activeStudents: '76',
    periodStartsAt: start,
    periodEndsAt: end,
  };
}
// ADR-006 group tenant: one group root and two leaf schools, so a school
// predicate can be tested while the tenant stays the same.
async function siblingSchools() {
  const tenantId = randomUUID(),
    rootId = randomUUID();
  await db.query(
    "INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'Pricing group','school_group',$1::uuid::text,'KE')",
    [tenantId]
  );
  const schoolIds = await db.transaction(async (tx) => {
    await tx.query(
      "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Pricing group','group')",
      [rootId, tenantId]
    );
    const ids = [];
    for (const name of ['First leaf', 'Second leaf']) {
      const organizationId = randomUUID();
      await tx.query(
        "INSERT INTO public.organizations(id,tenant_id,parent_organization_id,name,type) VALUES ($1,$2,$3,$4,'school')",
        [organizationId, tenantId, rootId, name]
      );
      ids.push(
        (
          await tx.query(
            'INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,$3) RETURNING id',
            [tenantId, organizationId, name]
          )
        ).rows[0].id
      );
    }
    return ids;
  });
  return schoolIds.map((schoolId) => ({ tenantId, schoolId }));
}
function service(calls = []) {
  const pool = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      return db.query(sql, values);
    },
  };
  return new PlatformPricingService(
    new PostgresPricingAdapter(pool),
    {
      school: (actor, school) => {
        assert.equal(actor, 'actor-1');
        assert.equal(school, scope.schoolId);
        return Promise.resolve(scope);
      },
    },
    () => start
  );
}
before(async () => {
  const result = await replayChain(
    fileURLToPath(new URL('../../supabase/migrations', import.meta.url))
  );
  db = result.db;
  assert.deepEqual(result.failures, []);
  const expected = expectedColumns(
    readFileSync(new URL('../../backend/prisma/schema.prisma', import.meta.url), 'utf8')
  );
  const delta = compare(
    {
      ...expected,
      models: expected.models,
    },
    await actualColumns(db)
  );
  assert.deepEqual(delta.mismatches, []);
  assert.equal(expected.models.filter((m) => tables.includes(m.table)).length, 5);
  assert.ok(delta.columns >= 40, 'non-vacuous new-model column comparison');
  console.log(
    `PERSISTENCE: whole chain replayed ${result.files.length} migrations; failures=0; new Prisma columns match`
  );
  // The practice seed is unapproved and is never read. This proof approves it,
  // as two operators would have to, before it can price anything.
  for (const [kind, table] of Object.entries(versionTables)) {
    const { rows } = await db.query(`SELECT id FROM public.${table}`);
    assert.equal(rows.length, 1, `one seed version: ${table}`);
    await approveVersion(kind, rows[0].id);
  }
  publicData = await queryDocument('SELECT public.platform_pricing_public_prices($1) AS document', [
    start,
  ]);
  scope = await fixture();
  otherScope = await fixture();
  [leafScope, siblingScope] = await siblingSchools();
  assert.equal(siblingScope.tenantId, leafScope.tenantId);
  assert.notEqual(siblingScope.schoolId, leafScope.schoolId);
  const mutation = process.env.PRICING_MUTATION;
  if (mutation) {
    const changes = {
      minimum: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        'greatest(subtotal,minimum)',
        'subtotal',
      ],
      rounding: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        "subtotal := (price->>'unit_minor')::numeric * students;",
        "subtotal := trunc((price->>'unit_minor')::numeric * students / 100) * 100;",
      ],
      fraction: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        'students <> trunc(students)',
        'false',
      ],
      scope: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'AND tenant_id = tenant FOR KEY SHARE',
        'FOR KEY SHARE',
      ],
      reconfirm: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'expected IS DISTINCT FROM calculated',
        'false',
      ],
      version: [
        'platform_pricing_public_prices(timestamptz)',
        'WHERE effective_at <= at_time',
        'WHERE true',
      ],
      future: [
        'platform_pricing_publish(text,timestamptz,jsonb,text)',
        'effective < statement_timestamp()',
        'false',
      ],
      replay: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'IF FOUND THEN',
        'IF false THEN',
      ],
      validation: ['platform_pricing_valid_payload(text,jsonb)', 'RETURN false;', 'RETURN true;'],
      float: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        "subtotal := (price->>'unit_minor')::numeric * students;",
        "subtotal := ((price->>'unit_minor')::float8 * students::float8)::numeric;",
      ],
      tax: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        "'tax',NULL,'prepaid'",
        "'tax','0','prepaid'",
      ],
      negative: ['platform_pricing_quote(text,numeric,timestamptz)', 'students < 0 OR ', ''],
      oversize: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        'OR students > 2147483647 ',
        '',
      ],
      default_region: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        "region := catalogue->'region_map'->'countries'->>country;",
        "region := coalesce(catalogue->'region_map'->'countries'->>country,'WORLD');",
      ],
      no_trial_terms: [
        'platform_pricing_quote(text,numeric,timestamptz)',
        "OR catalogue->'trial_terms' = 'null'::jsonb",
        '',
      ],
      identity: [
        'platform_pricing_public_prices(timestamptz)',
        "'tax',NULL,'prices',public.platform_pricing_payload(platform_price_list_versions)",
        "'tax',NULL,'prices',public.platform_pricing_payload(platform_price_list_versions),'published_by',published_by",
      ],
      actor: [
        'platform_pricing_publish(text,timestamptz,jsonb,text)',
        'OR actor IS NULL OR length(actor) NOT BETWEEN 1 AND 200',
        '',
      ],
      monotonic: [
        'platform_pricing_publish(text,timestamptz,jsonb,text)',
        'held.effective_at = effective',
        'false',
      ],
      period_window: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'period_end <= period_start',
        'false',
      ],
      conflict_actor: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'OR stored.accepted_by IS DISTINCT FROM actor',
        '',
      ],
      conflict_end: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'OR stored.period_ends_at <> period_end\n',
        '\n',
      ],
      read_tenant: [
        'platform_pricing_accepted(uuid,uuid,timestamptz)',
        'q.tenant_id = tenant AND ',
        '',
      ],
      read_school: [
        'platform_pricing_accepted(uuid,uuid,timestamptz)',
        'AND q.school_id = school ',
        '',
      ],
      write_tenant: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'WHERE tenant_id = tenant AND school_id = school AND',
        'WHERE school_id = school AND',
      ],
      write_school: [
        'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
        'WHERE tenant_id = tenant AND school_id = school AND',
        'WHERE tenant_id = tenant AND',
      ],
    };
    const sqlSwitches = {
      immutable_quotes: 'DROP TRIGGER pricing_no_rewrite ON public.platform_accepted_quotes',
      immutable_audit: 'DROP TRIGGER pricing_no_rewrite ON public.platform_pricing_publications',
      truncate: 'DROP TRIGGER pricing_no_truncate ON public.platform_accepted_quotes',
      service_dml: 'GRANT INSERT ON public.platform_price_list_versions TO service_role',
      exec_service:
        'GRANT EXECUTE ON FUNCTION public.platform_pricing_publish(text,timestamptz,jsonb,text) TO service_role',
      exec_browser:
        'GRANT EXECUTE ON FUNCTION public.platform_pricing_publish(text,timestamptz,jsonb,text) TO authenticated',
      exec_public:
        'GRANT EXECUTE ON FUNCTION public.platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text) TO PUBLIC',
    };
    if (mutation === 'timezone')
      await db.exec(
        "SET timezone='Africa/Nairobi'; ALTER FUNCTION public.platform_pricing_quote(text,numeric,timestamptz) RESET timezone"
      );
    else if (mutation === 'immutable')
      await db.exec('DROP TRIGGER pricing_no_rewrite ON public.platform_price_list_versions');
    else if (mutation === 'audit')
      await db.exec(
        'DROP TRIGGER pricing_publication_audit ON public.platform_trial_term_versions'
      );
    else if (mutation === 'regions')
      await db.exec(
        "DROP TRIGGER pricing_no_rewrite ON public.platform_region_map_versions; UPDATE public.platform_region_map_versions SET africa_countries=array_remove(africa_countries,'UG'), world_countries=array_append(world_countries,'UG')"
      );
    else if (mutation === 'trial')
      await db.exec(
        "DROP TRIGGER pricing_no_rewrite ON public.platform_trial_term_versions; UPDATE public.platform_trial_term_versions SET length_days=31"
      );
    else if (mutation === 'rls')
      await db.exec('ALTER TABLE public.platform_price_list_versions DISABLE ROW LEVEL SECURITY');
    else if (mutation === 'privileges')
      await db.exec('GRANT INSERT ON public.platform_price_list_versions TO anon');
    else if (sqlSwitches[mutation]) await db.exec(sqlSwitches[mutation]);
    else {
      const [signature, from, to] = changes[mutation] ?? [];
      assert.ok(signature, `unknown mutation ${mutation}`);
      const definition = (
        await db.query('SELECT pg_get_functiondef($1::regprocedure) AS definition', [signature])
      ).rows[0].definition;
      assert.ok(definition.includes(from), `mutation anchor ${mutation}`);
      await db.exec(definition.replaceAll(from, to));
    }
    console.log(`MUTATION_APPLIED: ${mutation}`);
  }
});
after(async () => {
  if (db) await db.close();
});

test('seeded regional prices and all minimum boundaries', async () => {
  for (const [country, boundary, unit, minimum, currency, period] of [
    ['KE', 75, 10000n, 750000n, 'KES', 'term'],
    ['UG', 75, 80n, 6000n, 'USD', 'term'],
    ['US', 50, 200n, 10000n, 'USD', 'month'],
  ]) {
    for (const count of [0, boundary - 1, boundary, boundary + 1]) {
      const q = await quote(country, String(count));
      const subtotal = BigInt(count) * unit;
      assert.equal(q.amount_minor, (subtotal < minimum ? minimum : subtotal).toString());
      assert.equal(q.subtotal_minor, subtotal.toString());
      assert.equal(q.minimum_applied, subtotal < minimum);
      assert.equal(q.currency, currency);
      assert.equal(q.period, period);
      assert.equal(q.period_starts_at, '2027-01-01T00:00:00+00:00');
      assert.equal(q.tax, null);
      assert.equal(q.prepaid, true);
      assert.equal(q.all_modules, true);
      assert.equal(q.setup_fee_minor, '0');
      assert.equal(q.sms_pricing, 'at_cost');
    }
  }
});

test('exact cents and integer-only count inputs never round money', async () => {
  assert.equal((await quote('UG', '101')).amount_minor, '8080');
  assert.equal((await quote('UG', '101.0')).amount_minor, '8080');
  for (const count of ['1.5', '-1', 'NaN', 'Infinity', '2147483648', null])
    await assert.rejects(quote('UG', count), /Invalid pricing input/);
  for (const country of ['ZZ', 'ke', '', null])
    await assert.rejects(quote(country, '100'), /Invalid pricing input|Pricing unavailable/);
  await assert.rejects(quote('KE', '1', new Date('2020-01-01T00:00:00Z')), /Pricing unavailable/);
});

test('region map covers all countries and areas without a wildcard', async () => {
  const countries = publicData.region_map.countries;
  assert.equal(Object.keys(countries).length, 249);
  const africa =
    'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH IO RE YT SH TF'.split(
      ' '
    );
  for (const country of africa) assert.equal((await quote(country, '100')).region, 'AFRICA');
  assert.equal(countries.KE, 'KENYA');
  assert.equal(countries.US, 'WORLD');
  assert.equal(countries.ZZ, undefined);
});

test('public portal and marketing reads carry trial terms, tax and no publisher identity', async () => {
  const data = await service().publicPrices();
  assert.equal(data.trial_terms.terms.length_days, 30);
  assert.equal(data.trial_terms.terms.sms_allowance, 0);
  for (const version of Object.values(data)) {
    assert.equal(version.version, 1);
    assert.equal(version.tax, null);
    assert.equal('published_by' in version, false);
  }
  const unavailable = await queryDocument(
    'SELECT public.platform_pricing_public_prices($1) AS document',
    [new Date('2020-01-01T00:00:00Z')]
  );
  assert.deepEqual(unavailable, {
    price_list: null,
    region_map: null,
    trial_terms: null,
  });
});

test('new versions affect the next billing period, never a period already begun', async () =>
  isolated(async () => {
    const current = await quote('KE', '100');
    const nextAt = new Date('2026-12-22T12:00:00Z');
    const prices = structuredClone(publicData.price_list.prices);
    prices.KENYA.unit_minor = '12000';
    const next = await inForceVersion('price_list', prices, nextAt);
    const map = { ...publicData.region_map.countries, UG: 'WORLD' };
    const mapVersion = await inForceVersion('region_map', map, nextAt);
    const trial = await inForceVersion(
      'trial_terms',
      { length_days: 31, sms_allowance: 5 },
      nextAt
    );
    assert.equal(next.version, 2);
    // A period that began before the new version keeps the price it began with.
    assert.deepEqual(await quote('KE', '100', new Date(nextAt.getTime() - 1)), {
      ...current,
      period_starts_at: '2026-12-22T11:59:59.999+00:00',
    });
    const future = await quote('KE', '100', nextAt);
    assert.equal(future.amount_minor, '1200000');
    assert.equal(future.price_list_version_id, next.id);
    assert.equal(future.region_map_version_id, mapVersion.id);
    assert.equal(future.trial_terms_version_id, trial.id);
    assert.equal((await quote('UG', '100', nextAt)).period, 'month');
    // Approved but not yet in force: no period is priced from it, however late.
    const waiting = structuredClone(prices);
    waiting.KENYA.unit_minor = '13000';
    const scheduled = await publish('price_list', waiting);
    await approveVersion('price_list', scheduled.id);
    const later2099 = await quote('KE', '100', new Date('2099-06-01T00:00:00Z'));
    assert.equal(later2099.price_list_version_id, next.id);
    assert.equal(later2099.amount_minor, '1200000');
    const stored = (
      await db.query(
        'SELECT length_days, sms_allowance, public.platform_pricing_payload(t) AS payload FROM public.platform_trial_term_versions t WHERE id=$1',
        [trial.id]
      )
    ).rows[0];
    assert.deepEqual(stored.payload, { length_days: 31, sms_allowance: 5 });
    assert.equal(stored.length_days, 31);
    assert.equal(stored.sms_allowance, 5);
  }));

test('products above Number safe integer range remain exact strings', async () =>
  isolated(async () => {
    const prices = structuredClone(publicData.price_list.prices);
    prices.WORLD.unit_minor = '999999999999999999';
    await inForceVersion('price_list', prices, new Date('2026-12-22T12:00:00Z'));
    const q = await quote('US', '2147483647');
    assert.equal(q.amount_minor, (999999999999999999n * 2147483647n).toString());
  }));

test('publication is audited atomically and rejects invalid or retroactive versions', async () =>
  isolated(async () => {
    const written = async (sql, values) => {
      const outcome = await queryDocument(sql, values);
      assert.equal(outcome.ok, true, outcome.reason);
      return outcome.document;
    };
    const draft = (at) =>
      written(
        "SELECT public.platform_price_draft('trial_terms',$1,$2::jsonb,$3,$4) AS document",
        [at, '{"length_days":30,"sms_allowance":10}', drafter, randomUUID()]
      );
    const approve = (id) =>
      written('SELECT public.platform_price_approve($1,$2,$3) AS document', [
        id,
        approver,
        randomUUID(),
      ]);
    await db.exec('SET LOCAL ROLE service_role');
    const published = await approve((await draft(new Date('2099-01-01T00:00:00Z'))).id);
    await db.exec('RESET ROLE');
    const events = (
      await db.query('SELECT * FROM public.platform_pricing_publications WHERE version_id=$1', [
        published.version_id,
      ])
    ).rows;
    assert.equal(events.length, 1);
    assert.equal(events[0].published_by, approver);
    assert.equal(events[0].kind, 'trial_terms');
    assert.equal(events[0].version, 2);
    const second = await draft(new Date('2100-01-01T00:00:00Z'));
    await db.exec('SAVEPOINT audit_failure');
    await db.exec(
      "CREATE FUNCTION public.pricing_test_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$; CREATE TRIGGER pricing_test_audit_failure BEFORE INSERT ON public.platform_pricing_publications FOR EACH ROW EXECUTE FUNCTION public.pricing_test_audit_failure()"
    );
    await assert.rejects(approve(second.id), /audit unavailable/);
    await db.exec('ROLLBACK TO audit_failure');
    assert.equal(
      (await db.query('SELECT count(*)::int AS n FROM public.platform_trial_term_versions')).rows[0]
        .n,
      2
    );
    console.log(
      'PERSISTENCE_WRITE: service_role approval published with one audit; audit failure rolled back the version'
    );
  }));

test('invalid publication payloads and past effective dates are refused', async () => {
  const invalid = [
    ['trial_terms', { length_days: 0, sms_allowance: 1 }],
    ['trial_terms', { length_days: 30, sms_allowance: -1 }],
    ['trial_terms', { length_days: 30.5, sms_allowance: 0 }],
    ['trial_terms', {}],
    ['trial_terms', []],
    // A key or value with no typed column must be refused, never dropped.
    ['trial_terms', { length_days: 30, sms_allowance: 0, extra: 1 }],
    ['region_map', { KE: 'KENYA', UG: 'ELSEWHERE' }],
    ['region_map', { KE: 'WORLD' }],
    ['region_map', { KE: 'KENYA', ZZ: 'INVALID' }],
    ['price_list', {}],
    [
      'price_list',
      {
        ...publicData.price_list.prices,
        WORLD: { ...publicData.price_list.prices.WORLD, unit_minor: '0.8' },
      },
    ],
  ];
  for (const [kind, payload] of invalid)
    await assert.rejects(publish(kind, payload), /check constraint/);
  await assert.rejects(publish('invalid', {}), /Invalid pricing publication/);
  await assert.rejects(
    publish('trial_terms', { length_days: 30, sms_allowance: 0 }, new Date('2026-12-22T00:01:00Z')),
    /Invalid pricing publication/
  );
  await isolated(async () => {
    await publish('trial_terms', { length_days: 30, sms_allowance: 0 });
    await db.exec('SAVEPOINT duplicate_effective');
    await assert.rejects(
      publish('trial_terms', { length_days: 30, sms_allowance: 0 }),
      /effective dates must increase/
    );
    await db.exec('ROLLBACK TO duplicate_effective');
  });
});

test('accepted quotes are exact, immutable, replay-safe and scoped through a real transport', async () =>
  isolated(async () => {
    const calls = [],
      svc = service(calls);
    await db.exec('SET LOCAL ROLE service_role');
    const expected = await svc.schoolQuote('actor-1', scope.schoolId);
    assert.deepEqual(await svc.quote('KE', '76'), expected);
    assert.equal(await svc.accepted('actor-1', scope.schoolId), null);
    const accepted = await svc.accept('actor-1', scope.schoolId, expected);
    assert.deepEqual(accepted.quote, expected);
    assert.equal(accepted.tenant_id, scope.tenantId);
    assert.equal(accepted.school_id, scope.schoolId);
    assert.deepEqual(calls[3].values, [
      scope.tenantId,
      scope.schoolId,
      'KE',
      '76',
      start,
      end,
      JSON.stringify(expected),
      'actor-1',
    ]);
    assert.deepEqual(await svc.accept('actor-1', scope.schoolId, expected), accepted);
    assert.deepEqual(await svc.accepted('actor-1', scope.schoolId), accepted);
    const original = { ...scope };
    try {
      scope.activeStudents = '77';
      assert.deepEqual(await svc.schoolQuote('actor-1', scope.schoolId), expected);
      assert.deepEqual(await svc.accept('actor-1', scope.schoolId, expected), accepted);
      scope.periodStartsAt = new Date('2027-05-01T00:00:00Z');
      scope.periodEndsAt = new Date('2027-09-01T00:00:00Z');
      assert.equal((await svc.schoolQuote('actor-1', scope.schoolId)).amount_minor, '770000');
    } finally {
      Object.assign(scope, original);
    }
    assert.equal(
      await queryDocument('SELECT public.platform_pricing_accepted($1,$2,$3) AS document', [
        otherScope.tenantId,
        scope.schoolId,
        start,
      ]),
      null
    );
    await db.exec('RESET ROLE');
    await db.exec('SAVEPOINT immutable_accept');
    await assert.rejects(
      db.query(
        'UPDATE public.platform_accepted_quotes SET amount_minor=amount_minor WHERE id=$1',
        [accepted.id]
      ),
      /immutable/
    );
    await db.exec('ROLLBACK TO immutable_accept');
    const next = new Date('2099-01-01T00:00:00Z');
    const prices = structuredClone(publicData.price_list.prices);
    prices.KENYA.unit_minor = '11000';
    await publish('price_list', prices, next);
    assert.deepEqual(await svc.accepted('actor-1', scope.schoolId), accepted);
    console.log(
      'PERSISTENCE_WRITE: service_role accepted quote read back unchanged; added students deferred to next period'
    );
  }));

test('forged acceptance, changed quantity, and swapped tenant-school are refused', async () => {
  const expected = await quote('KE', '76');
  const values = [
    scope.tenantId,
    scope.schoolId,
    'KE',
    '76',
    start,
    end,
    JSON.stringify(expected),
    'actor-1',
  ];
  const accept = (args) =>
    queryDocument(
      'SELECT public.platform_pricing_accept($1,$2,$3,$4::numeric,$5,$6,$7::jsonb,$8) AS document',
      args
    );
  await assert.rejects(
    accept(values.with(6, JSON.stringify({ ...expected, amount_minor: '1' }))),
    /reconfirmation/
  );
  await assert.rejects(accept(values.with(3, '77')), /reconfirmation/);
  await assert.rejects(accept(values.with(0, otherScope.tenantId)), /scope denied/);
  await assert.rejects(accept(values.with(5, start)), /Invalid pricing period/);
  await isolated(async () => {
    await accept(values);
    await db.exec('SAVEPOINT conflict');
    await assert.rejects(accept(values.with(7, 'actor-2')), /Accepted pricing conflict/);
    await db.exec('ROLLBACK TO conflict');
  });
});

test('published versions cannot be edited, deleted or truncated by operators', async () => {
  await service().accept('actor-1', scope.schoolId, await quote('KE', '76'));
  for (const table of tables) {
    for (const sql of [
      `UPDATE public.${table} SET id=id`,
      `DELETE FROM public.${table}`,
      `TRUNCATE public.${table}`,
    ]) {
      await assert.rejects(db.exec(sql), /immutable/);
    }
  }
});

test('browser privileges and independent RLS deny every new table and function', async () =>
  isolated(async () => {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const table of tables) {
        const result = await db.query(
          "SELECT has_table_privilege($1,$2,'INSERT') AS insert, has_table_privilege($1,$2,'UPDATE') AS update, has_table_privilege($1,$2,'DELETE') AS delete, relrowsecurity AS rls FROM pg_class WHERE oid=$2::regclass",
          [role, `public.${table}`]
        );
        assert.deepEqual(result.rows[0], {
          insert: false,
          update: false,
          delete: false,
          rls: true,
        });
      }
    }
    // Remove the outer schema/ACL barriers only inside this rollback-only proof,
    // so an empty SELECT demonstrates RLS rather than an earlier denial.
    await db.exec('GRANT USAGE ON SCHEMA public TO anon, authenticated');
    for (const table of tables)
      await db.exec(`GRANT SELECT ON public.${table} TO anon, authenticated`);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET LOCAL ROLE ${role}`);
      for (const table of tables)
        assert.deepEqual((await db.query(`SELECT * FROM public.${table}`)).rows, []);
      await db.exec('RESET ROLE');
      const allowed = (
        await db.query(
          "SELECT has_function_privilege($1,'public.platform_pricing_quote(text,numeric,timestamptz)','EXECUTE') AS allowed",
          [role]
        )
      ).rows[0].allowed;
      assert.equal(allowed, false);
    }
  }));

// Round 2 (FR-025..FR-030). These tests use their own billing period and roll
// back, so each behaves the same alone and in the whole file.
const later = new Date('2031-01-01T00:00:00Z');
const laterEnd = new Date('2031-05-01T00:00:00Z');
const acceptRaw = async (school, expected, { actor = 'actor-1', endsAt = laterEnd } = {}) =>
  queryDocument(
    'SELECT public.platform_pricing_accept($1,$2,$3,$4::numeric,$5,$6,$7::jsonb,$8) AS document',
    [school.tenantId, school.schoolId, 'KE', '76', later, endsAt, JSON.stringify(expected), actor]
  );
const readRaw = (tenantId, schoolId) =>
  queryDocument('SELECT public.platform_pricing_accepted($1,$2,$3) AS document', [
    tenantId,
    schoolId,
    later,
  ]);
const acceptedCount = async () =>
  (await db.query('SELECT count(*)::int AS n FROM public.platform_accepted_quotes')).rows[0].n;

test('accepted quote reads are scoped by tenant and by school', async () =>
  isolated(async () => {
    const accepted = await acceptRaw(leafScope, await quote('KE', '76', later));
    assert.deepEqual(await readRaw(leafScope.tenantId, leafScope.schoolId), accepted);
    assert.equal(await readRaw(otherScope.tenantId, leafScope.schoolId), null);
    assert.equal(await readRaw(leafScope.tenantId, siblingScope.schoolId), null);
    assert.equal(await readRaw(otherScope.tenantId, otherScope.schoolId), null);
  }));

test('a sibling school acceptance writes its own row and never returns another school', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    const before = await acceptedCount();
    const first = await acceptRaw(leafScope, expected);
    const second = await acceptRaw(siblingScope, expected);
    assert.equal(second.school_id, siblingScope.schoolId);
    assert.notEqual(second.id, first.id);
    assert.equal(await acceptedCount(), before + 2);
    assert.deepEqual(await readRaw(leafScope.tenantId, leafScope.schoolId), first);
  }));

test('a row filed under another tenant for the same school is neither returned nor reused', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    // The quote's own fields are the column names; the fixed terms have none.
    const columns = [
      'country',
      'active_students',
      'region',
      'currency',
      'period',
      'unit_minor',
      'minimum_minor',
      'subtotal_minor',
      'amount_minor',
      'minimum_applied',
      'price_list_version_id',
      'region_map_version_id',
      'trial_terms_version_id',
    ];
    const foreign = await queryDocument(
      `INSERT INTO public.platform_accepted_quotes AS q(tenant_id,school_id,period_starts_at,period_ends_at,accepted_by,${columns.join(',')})
       VALUES ($1,$2,$3,$4,'foreign-actor',${columns.map((_, i) => `$${i + 5}`).join(',')})
       RETURNING public.platform_accepted_quote_json(q) AS document`,
      [otherScope.tenantId, scope.schoolId, later, laterEnd, ...columns.map((c) => expected[c])]
    );
    assert.deepEqual(foreign, expected);
    const accepted = await acceptRaw(scope, expected);
    assert.equal(accepted.tenant_id, scope.tenantId);
    assert.equal(accepted.accepted_by, 'actor-1');
  }));

test('a school outside the tenant is refused', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    await assert.rejects(
      acceptRaw({ tenantId: otherScope.tenantId, schoolId: scope.schoolId }, expected),
      /scope denied/
    );
  }));

async function refusedKeepingTransaction(run, pattern) {
  await db.exec('SAVEPOINT refusal');
  await assert.rejects(run(), pattern);
  await db.exec('ROLLBACK TO refusal');
}

test('a replay by another actor is refused', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    await acceptRaw(scope, expected);
    await refusedKeepingTransaction(
      () => acceptRaw(scope, expected, { actor: 'actor-2' }),
      /Accepted pricing conflict/
    );
  }));

test('a replay with another window end is refused', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    await acceptRaw(scope, expected);
    await refusedKeepingTransaction(
      () => acceptRaw(scope, expected, { endsAt: new Date('2031-06-01T00:00:00Z') }),
      /Accepted pricing conflict/
    );
  }));

test('a billing window that does not end after it starts is refused', async () =>
  isolated(async () => {
    const expected = await quote('KE', '76', later);
    await refusedKeepingTransaction(
      () => acceptRaw(scope, expected, { endsAt: later }),
      /Invalid pricing period/
    );
  }));

test('an unmapped country is unavailable, never a default region', async () => {
  await assert.rejects(quote('ZZ', '100'), /Pricing unavailable/);
});

test('missing trial terms make the quote unavailable', async () =>
  isolated(async () => {
    await db.exec(
      'DROP TRIGGER pricing_no_rewrite ON public.platform_trial_term_versions; DELETE FROM public.platform_trial_term_versions'
    );
    await assert.rejects(quote('KE', '76'), /Pricing unavailable/);
  }));

test('a negative student count is refused', async () => {
  await assert.rejects(quote('UG', '-1'), /Invalid pricing input/);
});

test('a student count above the bound is refused', async () => {
  await assert.rejects(quote('UG', '2147483648'), /Invalid pricing input/);
});

test('a publication without a named actor is refused', async () =>
  isolated(async () => {
    for (const actor of ['', null, 'a'.repeat(201)])
      await refusedKeepingTransaction(
        () =>
          queryDocument('SELECT public.platform_pricing_publish($1,$2,$3::jsonb,$4) AS document', [
            'trial_terms',
            new Date('2099-01-01T00:00:00Z'),
            '{"length_days":30,"sms_allowance":0}',
            actor,
          ]),
        /Invalid pricing publication/
      );
  }));

test('a publication at an instant another version holds is refused; an earlier date is not', async () =>
  isolated(async () => {
    const terms = { length_days: 30, sms_allowance: 0 };
    await publish('trial_terms', terms, new Date('2100-01-01T00:00:00Z'));
    await refusedKeepingTransaction(
      () => publish('trial_terms', terms, new Date('2100-01-01T00:00:00Z')),
      /effective dates must increase/
    );
    // A scheduled version no longer blocks a correction dated before it.
    assert.equal((await publish('trial_terms', terms, new Date('2099-01-01T00:00:00Z'))).version, 3);
  }));

test('only the backend role may execute the pricing functions', async () => {
  const callable = [
    'platform_pricing_public_prices(timestamptz)',
    'platform_pricing_quote(text,numeric,timestamptz)',
    'platform_pricing_accept(uuid,uuid,text,numeric,timestamptz,timestamptz,jsonb,text)',
    'platform_pricing_accepted(uuid,uuid,timestamptz)',
  ];
  const internal = [
    // Publication only through the two-person approval: no role calls it.
    'platform_pricing_publish(text,timestamptz,jsonb,text)',
    'platform_pricing_valid_payload(text,jsonb)',
    'platform_pricing_immutable()',
    'platform_pricing_publication_audit()',
  ];
  for (const role of ['anon', 'authenticated', 'service_role']) {
    for (const signature of [...callable, ...internal]) {
      const { allowed } = (
        await db.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed", [
          role,
          `public.${signature}`,
        ])
      ).rows[0];
      assert.equal(
        allowed,
        role === 'service_role' && callable.includes(signature),
        `${role} ${signature}`
      );
    }
  }
});
