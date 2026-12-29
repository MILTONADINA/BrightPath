// Ledger BM-228, CTO ruling 1: migration 20261229210000 moves stored price JSON
// into typed columns and drops the JSON. Each condition is pinned here on rows
// seeded through the product's own SQL functions at the previous head.
// Not a Jest spec (it reads the migrations). Run:
//   node --test --test-concurrency=1 docs/evidence/platform-price-list-typed-columns.test.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const TARGET = '20261229210000_platform_pricing_typed_columns.sql';
const operatorA = randomUUID();
const operatorB = randomUUID();
const price = (currency, period, unit_minor, minimum_minor) => ({
  currency,
  period,
  unit_minor,
  minimum_minor,
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
});
const payloads = {
  price_list: {
    KENYA: price('KES', 'term', '12345', '700000'),
    AFRICA: price('USD', 'term', '91', '6100'),
    WORLD: price('USD', 'month', '210', '11000'),
  },
  region_map: { KE: 'KENYA', UG: 'AFRICA', FR: 'WORLD' },
  trial_terms: { length_days: 14, sms_allowance: 5 },
};
let db, scope, offerId, periodStart, periodEnd, quote, offerRequest, documentsBefore, countsBefore;

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const tables = [
  'platform_price_list_versions',
  'platform_region_map_versions',
  'platform_trial_term_versions',
  'platform_price_drafts',
  'platform_accepted_quotes',
  'platform_school_offers',
];
const counts = async () => {
  const out = {};
  for (const table of tables) out[table] = await one(`SELECT count(*)::int FROM public.${table}`);
  return out;
};
const documents = async () => ({
  inForce: await one('SELECT public.platform_price_in_force()'),
  versions: (
    await db.query(
      `SELECT v.document FROM unnest(ARRAY['price_list','region_map','trial_terms']) k,
         LATERAL public.platform_price_version_rows(k) v ORDER BY k, v.row_id`
    )
  ).rows,
  accepted: await one('SELECT public.platform_pricing_accepted($1,$2,$3)', [
    scope.tenantId,
    scope.schoolId,
    periodStart,
  ]),
  offer: await one('SELECT public.platform_school_offer_view($1)', [offerId]),
});

// Stored pricing rows are immutable; only the fixture may edit them.
async function asFixture(run) {
  await db.exec('SET session_replication_role = replica');
  try {
    return await run();
  } finally {
    await db.exec('SET session_replication_role = origin');
  }
}

async function seed() {
  for (const id of [operatorA, operatorB]) {
    await db.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [id, `${id}@test.invalid`]);
    await db.query(
      "INSERT INTO public.users(id,email,first_name,last_name,updated_at) VALUES ($1,$2,'Test','Operator',now()) ON CONFLICT (id) DO NOTHING",
      [id, `${id}@test.invalid`]
    );
  }
  const tenantId = randomUUID();
  await db.query(
    "INSERT INTO public.tenants(id,name,type,slug,country_code,currency) VALUES ($1,'Test','school',$1::uuid::text,'KE','KES')",
    [tenantId]
  );
  scope = await db.transaction(async (tx) => {
    const organizationId = randomUUID();
    await tx.query(
      "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School','school')",
      [organizationId, tenantId]
    );
    const { rows } = await tx.query(
      "INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,'School') RETURNING id",
      [tenantId, organizationId]
    );
    return { tenantId, schoolId: rows[0].id };
  });
  let effective;
  let offset = 1500;
  for (const [kind, payload] of Object.entries(payloads)) {
    effective = new Date(Date.now() + (offset += 100));
    const drafted = await one('SELECT public.platform_price_draft($1,$2,$3,$4,$5)', [
      kind,
      effective.toISOString(),
      JSON.stringify(payload),
      operatorA,
      randomUUID(),
    ]);
    assert.equal(drafted.ok, true, JSON.stringify(drafted));
    const approved = await one("SELECT public.platform_price_approve($1,$2,$3,'{}'::uuid[])", [
      drafted.document.id,
      operatorB,
      randomUUID(),
    ]);
    assert.equal(approved.ok, true, JSON.stringify(approved));
  }
  await delay(effective.getTime() - Date.now() + 300);
  periodStart = new Date().toISOString();
  periodEnd = new Date(Date.now() + 100 * 86_400_000).toISOString();
  quote = await one("SELECT public.platform_pricing_quote('KE',10,$1)", [periodStart]);
  await one("SELECT public.platform_pricing_accept($1,$2,'KE',10,$3,$4,$5,'fixture')", [
    scope.tenantId,
    scope.schoolId,
    periodStart,
    periodEnd,
    JSON.stringify(quote),
  ]);
  offerRequest = {
    valid_from: new Date(Date.now() - 60_000).toISOString(),
    valid_to: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    entitlement_ends_at: new Date(Date.now() + 120 * 86_400_000).toISOString(),
    tax_code: 'TEST-TAX',
    tax_rate: '0.1600',
    entitlements: { seats: 5 },
    terms_ref: 'TEST-TERMS-1',
  };
  const offer = await one('SELECT public.platform_school_offer_draft($1,$2,$3,$4)', [
    scope.schoolId,
    operatorA,
    'seed-offer',
    JSON.stringify(offerRequest),
  ]);
  assert.equal(offer.ok, true, JSON.stringify(offer));
  offerId = offer.document.offer_id;
}

before(async () => {
  const replay = await replayChain(MIGRATIONS, { upTo: '20261229209999' });
  db = replay.db;
  assert.deepEqual(replay.failures, []);
  await db.exec("SET TIME ZONE 'UTC'");
  await seed();
  documentsBefore = await documents();
  countsBefore = await counts();
  for (const table of tables) assert.ok(countsBefore[table] > 0, `${table} is seeded`);
});
after(async () => {
  await db?.close();
});

const migrate = async () => {
  try {
    await db.exec(readFileSync(`${MIGRATIONS}/${TARGET}`, 'utf8'));
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
};

/** Alter one stored document, expect the whole migration to fail, put it back. */
async function refuses(table, column, expression, { constraint, key = 'ctid' } = {}) {
  const definition =
    constraint &&
    (await one('SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = $1', [
      constraint,
    ]));
  if (constraint) await db.exec(`ALTER TABLE public.${table} DROP CONSTRAINT ${constraint}`);
  const row = (
    await db.query(
      `SELECT ${key}::text AS key, ${column}::text AS value FROM public.${table} LIMIT 1`
    )
  ).rows[0];
  await asFixture(() =>
    db.query(`UPDATE public.${table} SET ${column} = ${expression} WHERE ${key}::text = $1`, [
      row.key,
    ])
  );
  const stored = `SELECT jsonb_agg(${column} ORDER BY ${column}::text) FROM public.${table}`;
  const altered = await one(stored);
  try {
    await assert.rejects(migrate(), new RegExp(`${table}: 1 of \\d+ rows`));
    assert.deepEqual(await one(stored), altered, 'the failed migration keeps the document');
  } finally {
    const [{ present }] = (
      await db.query(
        'SELECT count(*)::int AS present FROM information_schema.columns WHERE table_name = $1 AND column_name = $2',
        [table, column]
      )
    ).rows;
    if (present) {
      // The update above made a new row version, so find the row by its content.
      await asFixture(() =>
        db.query(
          `UPDATE public.${table} SET ${column} = $1::jsonb WHERE ctid = (SELECT ctid FROM public.${table} WHERE ${column} = (SELECT ${expression.replaceAll(column, '$1::jsonb')}) LIMIT 1)`,
          [row.value]
        )
      );
      if (constraint)
        await db.exec(`ALTER TABLE public.${table} ADD CONSTRAINT ${constraint} ${definition}`);
    }
  }
}

test('a quote with a key that has no typed column makes the migration fail', () =>
  refuses('platform_accepted_quotes', 'quote', `quote || '{"discount_minor":"1"}'`));

test('a quote value of another JSON type makes the migration fail', () =>
  refuses('platform_accepted_quotes', 'quote', `jsonb_set(quote, '{unit_minor}', '12345')`));

test('a price list with a key that has no typed column makes the migration fail', () =>
  refuses('platform_price_list_versions', 'payload', `jsonb_set(payload, '{KENYA,extra}', '1')`, {
    constraint: 'platform_price_list_versions_payload_check',
  }));

test('a region map value outside the three regions makes the migration fail', () =>
  refuses('platform_region_map_versions', 'payload', `payload || '{"TZ":"MARS"}'`, {
    constraint: 'platform_region_map_versions_payload_check',
  }));

test('trial terms with an unknown key make the migration fail', () =>
  refuses('platform_trial_term_versions', 'payload', `payload || '{"grace_days":1}'`, {
    constraint: 'platform_trial_term_versions_payload_check',
  }));

test('a draft with an unknown key makes the migration fail', () =>
  refuses('platform_price_drafts', 'payload', `payload || '{"grace_days":1}'`, {
    constraint: 'platform_price_drafts_payload',
  }));

test('a school offer request with an unknown key makes the migration fail', () =>
  refuses('platform_school_offers', 'request', `request || '{"discount_minor":"1"}'`));

test('a school offer request value of another JSON type makes the migration fail', () =>
  refuses('platform_school_offers', 'request', `jsonb_set(request, '{tax_rate}', '0.16')`));

test('entitlements that the commercial offer no longer holds make the migration fail', () =>
  refuses('platform_school_offers', 'request', `jsonb_set(request, '{entitlements}', '{"seats":9}')`));

test('seeded rows move to typed columns: same rows, same documents, JSON gone', async () => {
  await migrate();
  assert.deepEqual(await counts(), countsBefore);
  assert.deepEqual(await documents(), documentsBefore);
  const jsonColumns = await db.query(
    `SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ANY($1) AND data_type = 'jsonb'`,
    [tables]
  );
  assert.deepEqual(jsonColumns.rows, []);
});

test('money is integer minor units beside its currency column', async () => {
  const { rows } = await db.query(
    `SELECT table_name, column_name, udt_name, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ANY($1)
        AND (column_name LIKE '%minor' OR column_name LIKE '%currency')`,
    [tables]
  );
  const column = (table, name) => rows.find((r) => r.table_name === table && r.column_name === name);
  const money = rows.filter((r) => r.column_name.endsWith('_minor'));
  assert.equal(money.length, 6 + 6 + 4 + 1, JSON.stringify(money));
  for (const amount of money) {
    const region = /^(kenya|africa|world)_/.exec(amount.column_name)?.[0] ?? '';
    const currency = column(amount.table_name, `${region}currency`);
    assert.ok(currency, `${amount.table_name}.${amount.column_name} has a currency column`);
    // The offer's amount_minor predates this migration and stays numeric.
    if (amount.table_name !== 'platform_school_offers') assert.equal(amount.udt_name, 'int8');
    // A draft holds one kind of document; its CHECK requires all or none.
    if (amount.table_name !== 'platform_price_drafts') {
      assert.equal(amount.is_nullable, 'NO');
      assert.equal(currency.is_nullable, 'NO');
    }
  }
});

test('writers replay against the typed columns', async () => {
  const offer = await one('SELECT public.platform_school_offer_draft($1,$2,$3,$4)', [
    scope.schoolId,
    operatorA,
    'seed-offer',
    JSON.stringify(offerRequest),
  ]);
  assert.deepEqual(offer, { ok: true, document: documentsBefore.offer });
  const accepted = await one(
    "SELECT public.platform_pricing_accept($1,$2,'KE',10,$3,$4,$5,'fixture')",
    [scope.tenantId, scope.schoolId, periodStart, periodEnd, JSON.stringify(quote)]
  );
  assert.deepEqual(accepted, documentsBefore.accepted);
});
