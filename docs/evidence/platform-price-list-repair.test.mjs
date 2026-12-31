// Host-only proof of the price list repairs (round 3 findings F1-F9 and the
// round 4 criteria). The whole migration chain is replayed into PGlite and the
// pricing functions are called directly. Each test rolls back, except the two
// at the end that need the clock to move. Prices are synthetic test values.
// Run: node --test --test-concurrency=1 docs/evidence/platform-price-list-repair.test.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const operatorA = randomUUID();
const operatorB = randomUUID();
const tables = {
  price_list: 'platform_price_list_versions',
  region_map: 'platform_region_map_versions',
  trial_terms: 'platform_trial_term_versions',
};
let db;
let inRollback = false;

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
const prices = (kenyaUnit, kenyaMinimum = '750000') => ({
  KENYA: price('KES', 'term', kenyaUnit, kenyaMinimum),
  AFRICA: price('USD', 'term', '80', '6000'),
  WORLD: price('USD', 'month', '200', '10000'),
});
const regions = { KE: 'KENYA', UG: 'AFRICA', US: 'WORLD' };
const terms = (days) => ({ length_days: days, sms_allowance: 0 });

const document = async (sql, values = []) => (await db.query(sql, values)).rows[0].document;
const at = async (offset) =>
  (await db.query('SELECT now() + $1::interval AS t', [offset])).rows[0].t;
const inForce = () => document('SELECT public.platform_price_in_force() AS document');
const publicPrices = (when) =>
  document('SELECT public.platform_pricing_public_prices($1) AS document', [when]);
const quote = (when, students = '100', country = 'KE') =>
  document('SELECT public.platform_pricing_quote($1,$2::numeric,$3) AS document', [
    country,
    students,
    when,
  ]);
const accept = (scope, when, end, expected) =>
  document(
    'SELECT public.platform_pricing_accept($1,$2,$3,$4::numeric,$5,$6,$7::jsonb,$8) AS document',
    [scope.tenantId, scope.schoolId, 'KE', '100', when, end, JSON.stringify(expected), 'actor-1']
  );
const draftPrice = (kind, effective, payload, actor = operatorA, intent = randomUUID()) =>
  document('SELECT public.platform_price_draft($1,$2,$3::jsonb,$4,$5) AS document', [
    kind,
    effective,
    JSON.stringify(payload),
    actor,
    intent,
  ]);
const approvePrice = (draft, actor = operatorB, intent = randomUUID()) =>
  document('SELECT public.platform_price_approve($1,$2,$3) AS document', [draft, actor, intent]);
const listed = async (kind) =>
  (await document('SELECT public.platform_price_versions($1,NULL,100) AS document', [kind])).items;
const approveNaming = (draft, replaces, actor = operatorB, intent = randomUUID()) =>
  document('SELECT public.platform_price_approve($1,$2,$3,$4::uuid[]) AS document', [
    draft,
    actor,
    intent,
    replaces,
  ]);
const states = async (kind) =>
  Object.fromEntries((await listed(kind)).map((v) => [v.id, v.state]));
const unstated = (...ids) => ({
  ok: false,
  reason: 'supersedes_not_stated',
  would_supersede: [...ids].sort(),
});
const offerRequest = async (change = {}) => ({
  valid_from: (await at('-1 minute')).toISOString(),
  valid_to: (await at('30 days')).toISOString(),
  entitlement_ends_at: (await at('120 days')).toISOString(),
  tax_code: 'TEST-TAX',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS-1',
  ...change,
});
const draftOffer = async (school, change = {}, intent = randomUUID()) =>
  document('SELECT public.platform_school_offer_draft($1,$2,$3,$4::jsonb) AS document', [
    school.schoolId,
    operatorA,
    intent,
    JSON.stringify(await offerRequest(change)),
  ]);
const approveOffer = (offerId, actor = operatorB, intent = randomUUID()) =>
  document('SELECT public.platform_school_offer_approve($1,$2,$3) AS document', [
    offerId,
    actor,
    intent,
  ]);
const offerRow = async (offerId) =>
  (await db.query('SELECT * FROM public.commercial_offers WHERE id=$1', [offerId])).rows[0];
const approvalCount = async (offerId) =>
  (
    await db.query(
      'SELECT count(*)::int AS n FROM public.platform_school_offer_approvals WHERE offer_id=$1',
      [offerId]
    )
  ).rows[0].n;

/** Runs `work` in a transaction that is always rolled back. */
async function rolledBack(work) {
  await db.exec('BEGIN');
  inRollback = true;
  try {
    await work();
  } finally {
    inRollback = false;
    await db.exec('ROLLBACK');
  }
}
async function raises(work, pattern, message) {
  await db.exec('SAVEPOINT refusal');
  await assert.rejects(work, pattern, message);
  await db.exec('ROLLBACK TO refusal');
}
const refused = (outcome, reason, message) =>
  assert.deepEqual(outcome, { ok: false, reason }, message);
const ok = (outcome) => {
  assert.equal(outcome.ok, true, JSON.stringify(outcome));
  return outcome.document;
};

/** Fixture only: a version that already carries its approval fact, at any date. */
async function approved(kind, payload, effective) {
  const version = await db.query(
    `INSERT INTO public.${tables[kind]}(version,effective_at,published_by,payload)
     SELECT coalesce(max(version),0)+1, $1, 'fixture', $2::jsonb FROM public.${tables[kind]}
     RETURNING id`,
    [effective, JSON.stringify(payload)]
  );
  const draft = await db.query(
    `INSERT INTO public.platform_price_drafts(kind,effective_at,payload,drafted_by,intent_id)
     VALUES ($1,$2,$3::jsonb,$4,$5) RETURNING id`,
    [kind, effective, JSON.stringify(payload), operatorA, randomUUID()]
  );
  await db.query(
    `INSERT INTO public.platform_price_approvals(draft_id,drafted_by,approved_by,intent_id,kind,version_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [draft.rows[0].id, operatorA, operatorB, randomUUID(), kind, version.rows[0].id]
  );
  return version.rows[0].id;
}
async function allApproved(kenyaUnit = '10000', offset = '-1 hour') {
  const effective = await at(offset);
  return {
    price_list: await approved('price_list', prices(kenyaUnit), effective),
    region_map: await approved('region_map', regions, effective),
    trial_terms: await approved('trial_terms', terms(30), effective),
  };
}

// Inside a rolled-back test the statements join it; outside they commit together.
async function school(country = 'KE', currency = 'KES') {
  const tenantId = randomUUID();
  const organizationId = randomUUID();
  if (!inRollback) await db.exec('BEGIN');
  await db.query(
    "INSERT INTO public.tenants(id,name,type,slug,country_code,currency) VALUES ($1,'Test','school',$1::uuid::text,$2,$3)",
    [tenantId, country, currency]
  );
  await db.query(
    "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Test school','school')",
    [organizationId, tenantId]
  );
  const { rows } = await db.query(
    "INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,'Test school') RETURNING id",
    [tenantId, organizationId]
  );
  if (!inRollback) await db.exec('COMMIT');
  return { tenantId, organizationId, schoolId: rows[0].id };
}
async function enrol(scope, count, status = 'enrolled', enrolmentDeleted = false) {
  await db.exec('SET session_replication_role = replica');
  try {
    for (let i = 0; i < count; i += 1) {
      const studentId = randomUUID();
      await db.query(
        "INSERT INTO public.students(id,tenant_id,organization_id,admission_number,first_name,last_name) VALUES ($1,$2,$3,$1::uuid::text,'T','T')",
        [studentId, scope.tenantId, scope.organizationId]
      );
      await db.query(
        'INSERT INTO public.student_enrollments(tenant_id,student_id,academic_year_id,grade_level_id,class_section_id,status,enrollment_date,deleted_at) VALUES ($1,$2,$3,$4,$5,$6,current_date,$7)',
        [
          scope.tenantId,
          studentId,
          randomUUID(),
          randomUUID(),
          randomUUID(),
          status,
          enrolmentDeleted ? new Date() : null,
        ]
      );
    }
  } finally {
    await db.exec('SET session_replication_role = origin');
  }
}

// REPAIR_MUTATION removes one guard from the DISPOSABLE database only; no
// migration file is changed. A target that is absent fails the hook. Run every
// mutant: node docs/evidence/platform-price-list-repair-mutations.mjs
async function applyMutation() {
  const name = process.env.REPAIR_MUTATION;
  if (!name) return;
  const { mutations } = await import('./platform-price-list-repair-mutations.mjs');
  const mutation = mutations[name];
  assert.ok(mutation, `unknown mutation ${name}`);
  if (mutation.sql) {
    await db.exec(mutation.sql);
  } else {
    const { rows } = await db.query('SELECT pg_get_functiondef($1::regprocedure) AS d', [
      `public.${mutation.fn}`,
    ]);
    assert.ok(rows[0].d.includes(mutation.from), `mutation target missing: ${name}`);
    await db.exec(rows[0].d.replaceAll(mutation.from, () => mutation.to));
  }
  console.log(`MUTATION_APPLIED: ${name}`);
}

before(async () => {
  const replay = await replayChain(
    fileURLToPath(new URL('../../supabase/migrations', import.meta.url))
  );
  db = replay.db;
  assert.deepEqual(replay.failures, []);
  await db.exec("SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';");
  console.log(`PERSISTENCE: whole chain replayed ${replay.files.length} migrations; failures=0`);
  await applyMutation();
  for (const id of [operatorA, operatorB]) {
    await db.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [id, `${id}@test.invalid`]);
    await db.query(
      "INSERT INTO public.users(id,email,first_name,last_name,updated_at) VALUES ($1,$2,'Test','Operator',now()) ON CONFLICT (id) DO NOTHING",
      [id, `${id}@test.invalid`]
    );
  }
});
after(async () => {
  await db?.close();
});

test('AC4 with no approved version the read is unavailable and nothing is quoted or accepted', () =>
  rolledBack(async () => {
    const scope = await school();
    const now = await at('0 seconds');
    assert.deepEqual(await publicPrices(now), {
      price_list: null,
      region_map: null,
      trial_terms: null,
    });
    await raises(() => quote(now), /Pricing unavailable/);
    await raises(async () => accept(scope, now, await at('90 days'), {}), /Pricing unavailable/);
    assert.equal(
      (await db.query('SELECT count(*)::int AS n FROM public.platform_accepted_quotes')).rows[0].n,
      0
    );
  }));

test('AC1 the public read, quote and accept use only approved versions in force', () =>
  rolledBack(async () => {
    const scope = await school();
    const ids = await allApproved('12345');
    // Newer and already effective, but published with no approval fact.
    await db.query(
      `INSERT INTO public.platform_price_list_versions(version,effective_at,published_by,payload)
       SELECT max(version)+1, now() - interval '1 minute', 'unapproved', $1::jsonb FROM public.platform_price_list_versions`,
      [JSON.stringify(prices('99999'))]
    );
    // A draft is not a version; an approved one dated ahead is not in force.
    ok(await draftPrice('price_list', await at('1 day'), prices('55555')));
    await approved('price_list', prices('77777'), await at('7 days'));
    const now = await at('0 seconds');
    assert.equal((await publicPrices(now)).price_list.id, ids.price_list);
    const quoted = await quote(now);
    assert.equal(quoted.unit_minor, '12345');
    const later = await at('30 days');
    assert.equal((await publicPrices(later)).price_list.id, ids.price_list);
    assert.equal((await quote(later)).price_list_version_id, ids.price_list);
    const forged = { ...(await quote(later)), unit_minor: '77777', amount_minor: '7777700' };
    await raises(async () => accept(scope, later, await at('120 days'), forged), /reconfirmation/);
    const accepted = await accept(scope, later, await at('120 days'), await quote(later));
    assert.equal(accepted.quote.amount_minor, '1234500');
  }));

test('AC2 a quote accepted earlier keeps its stored amount after a new approved version', () =>
  rolledBack(async () => {
    const scope = await school();
    await allApproved('10000');
    const start = await at('1 day');
    const end = await at('100 days');
    const accepted = await accept(scope, start, end, await quote(start));
    await approved('price_list', prices('20000'), await at('-1 minute'));
    assert.equal((await quote(start)).amount_minor, '2000000');
    assert.deepEqual(await accept(scope, start, end, accepted.quote), accepted);
    assert.equal(
      await document(
        "SELECT public.platform_pricing_accepted($1,$2,$3)->'quote'->>'amount_minor' AS document",
        [scope.tenantId, scope.schoolId, start]
      ),
      '1000000'
    );
  }));

test('AC3 the backend role cannot publish by itself; approval still publishes', () =>
  rolledBack(async () => {
    const effective = await at('1 day');
    await db.exec('SET LOCAL ROLE service_role');
    await raises(
      () =>
        db.query("SELECT public.platform_pricing_publish('trial_terms',$1,$2::jsonb,'backend')", [
          effective,
          JSON.stringify(terms(30)),
        ]),
      /permission denied for function platform_pricing_publish/
    );
    const draft = ok(await draftPrice('trial_terms', effective, terms(21)));
    const published = ok(await approvePrice(draft.id));
    await db.exec('RESET ROLE');
    const audit = await db.query(
      'SELECT published_by FROM public.platform_pricing_publications WHERE version_id=$1',
      [published.version_id]
    );
    assert.deepEqual(audit.rows, [{ published_by: operatorB }]);
  }));

test('F1 an enrolment still holding the legacy status active is billed', () =>
  rolledBack(async () => {
    await allApproved('10000');
    const scope = await school();
    await enrol(scope, 90, 'active');
    await enrol(scope, 10, 'enrolled');
    await enrol(scope, 5, 'withdrawn');
    const offer = ok(await draftOffer(scope));
    assert.equal(offer.active_students, '100');
    assert.equal(offer.amount_minor, '1000000');
  }));

test('F2 a far-future approved version is superseded by a later approval with an earlier date', () =>
  rolledBack(async () => {
    const typo = ok(await draftPrice('region_map', '2126-01-01T00:00:00Z', regions));
    const mistaken = ok(await approvePrice(typo.id));
    const fix = ok(await draftPrice('region_map', await at('1 day'), regions));
    const corrected = ok(await approveNaming(fix.id, [mistaken.version_id]));
    const states = Object.fromEntries((await listed('region_map')).map((v) => [v.id, v.state]));
    assert.equal(states[corrected.id], 'approved');
    assert.equal(states[typo.id], 'superseded');
  }));

test('F2 once both have taken effect the latest approved version applies, in reader and public read', () =>
  rolledBack(async () => {
    await allApproved('10000');
    await approved('price_list', prices('99000'), await at('-10 minutes'));
    const correction = await approved('price_list', prices('11000'), await at('-20 minutes'));
    assert.equal((await inForce()).price_list.id, correction);
    assert.equal((await publicPrices(await at('0 seconds'))).price_list.id, correction);
  }));

test('F2 a draft made before the scheduled version was approved cannot cancel it', () =>
  rolledBack(async () => {
    const stale = ok(await draftPrice('trial_terms', await at('1 day'), terms(10)));
    const scheduled = ok(await draftPrice('trial_terms', await at('2 days'), terms(20)));
    ok(await approvePrice(scheduled.id));
    refused(await approvePrice(stale.id), 'effective_not_later');
  }));

test('F2 an effective time already held by another version is refused with a stable reason', () =>
  rolledBack(async () => {
    const effective = await at('1 day');
    const first = ok(await draftPrice('trial_terms', effective, terms(10)));
    ok(await approvePrice(first.id));
    const second = ok(await draftPrice('trial_terms', effective, terms(20)));
    refused(await approvePrice(second.id), 'effective_not_later');
  }));

// Round 2 finding 5: an approval dated before a scheduled version cancels it.
const corrections = {
  price_list: [prices('10000'), prices('12000'), prices('10500')],
  region_map: [regions, { ...regions, TZ: 'AFRICA' }, { ...regions, FR: 'WORLD' }],
  trial_terms: [terms(30), terms(14), terms(21)],
};
test('R2F5 an approval that would cancel a scheduled price is refused until the approver names it', () =>
  rolledBack(async () => {
    await allApproved();
    for (const [kind, [, later, correction]] of Object.entries(corrections)) {
      const rise = ok(await draftPrice(kind, await at('2 days'), later));
      const scheduled = ok(await approvePrice(rise.id));
      const interim = ok(await draftPrice(kind, await at('1 day'), correction));
      const key = randomUUID();
      const expected = unstated(scheduled.version_id);
      assert.deepEqual(await approvePrice(interim.id, operatorB, key), expected, kind);
      assert.deepEqual(await approveNaming(interim.id, [randomUUID()]), expected, kind);
      assert.deepEqual(
        await approveNaming(interim.id, [scheduled.version_id, randomUUID()]),
        expected,
        kind
      );
      assert.deepEqual(await states(kind).then((s) => [s[rise.id], s[interim.id]]), [
        'approved',
        'draft',
      ]);
      await db.exec('SET LOCAL ROLE service_role');
      const done = ok(
        await approveNaming(interim.id, [scheduled.version_id], operatorB, key)
      );
      await db.exec('RESET ROLE');
      assert.deepEqual(await states(kind).then((s) => [s[rise.id], s[interim.id]]), [
        'superseded',
        'approved',
      ]);
      // An exact replay answers the first result.
      assert.deepEqual(
        ok(await approveNaming(interim.id, [scheduled.version_id], operatorB, key)),
        done
      );
    }
  }));

test('R2F5 only the versions still scheduled are named: not one already replaced or in force', () =>
  rolledBack(async () => {
    await allApproved();
    const first = ok(await draftPrice('trial_terms', await at('3 days'), terms(14)));
    const scheduled = ok(await approvePrice(first.id));
    const second = ok(await draftPrice('trial_terms', await at('2 days'), terms(21)));
    const replacing = ok(await approveNaming(second.id, [scheduled.version_id]));
    const third = ok(await draftPrice('trial_terms', await at('1 day'), terms(28)));
    assert.deepEqual(await approvePrice(third.id), unstated(replacing.version_id));
    ok(await approveNaming(third.id, [replacing.version_id]));
  }));

test('R2F5 naming a version an approval would not replace is refused', () =>
  rolledBack(async () => {
    const ids = await allApproved();
    const later = ok(await draftPrice('trial_terms', await at('1 day'), terms(14)));
    assert.deepEqual(await approveNaming(later.id, [ids.trial_terms]), unstated());
    ok(await approveNaming(later.id, []));
  }));

test('F3 a price list offer cannot leave draft outside the price list approval', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    const offer = ok(await draftOffer(scope));
    await db.exec('SET LOCAL ROLE service_role');
    // The statement the catalogue approval issues (commercial-offer.service.ts).
    for (const state of ['approved', 'retired'])
      await raises(
        () =>
          db.query(
            "UPDATE public.commercial_offers SET state=$3, approved_by=$2, approved_at=now() WHERE id=$1 AND state='draft'",
            [offer.offer_id, operatorB, state]
          ),
        /approved only through the price list approval/,
        state
      );
    ok(await approveOffer(offer.offer_id));
    await db.exec('RESET ROLE');
    assert.equal((await offerRow(offer.offer_id)).state, 'approved');
  }));

const alterations = {
  price_amount: "price_amount = 1.00",
  billing_period: "billing_period = 'year'",
  currency: "currency = 'USD'",
  plan_code: "plan_code = 'other-plan'",
  offer_key: "offer_key = 'other-key'",
  cohort: "cohort = 'other'",
  trial_days: "trial_days = 30, trial_conversion = 'none'",
  tax_code: "tax_code = 'OTHER'",
  tax_rate: 'tax_rate = 0.5',
  entitlements: `entitlements = '{"everything":true}'`,
  terms_ref: "terms_ref = 'OTHER-TERMS'",
  valid_from: "valid_from = valid_from - interval '1 day'",
  valid_to: "valid_to = '9999-12-31'",
  entitlement_ends_at: "entitlement_ends_at = '9999-12-31'",
};
test('F8 a draft offer row changed after it was priced is not approved', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    const offer = ok(await draftOffer(scope));
    for (const [field, change] of Object.entries(alterations)) {
      await db.exec('SAVEPOINT altered');
      await db.query(`UPDATE public.commercial_offers SET ${change} WHERE id=$1`, [offer.offer_id]);
      refused(await approveOffer(offer.offer_id), 'offer_altered', field);
      assert.equal(await approvalCount(offer.offer_id), 0, field);
      await db.exec('ROLLBACK TO altered');
    }
    ok(await approveOffer(offer.offer_id));
  }));

const worldChanges = [
  ['school_unavailable', 'UPDATE public.schools SET archived_at=now() WHERE id=$1', 'schoolId'],
  ['school_unavailable', 'UPDATE public.schools SET is_active=false WHERE id=$1', 'schoolId'],
  ['currency_mismatch', "UPDATE public.tenants SET currency='USD' WHERE id=$1", 'tenantId'],
  ['country_changed', "UPDATE public.tenants SET country_code='US' WHERE id=$1", 'tenantId'],
];
test('F9 approval re-checks the school, the tenant currency and the tenant country', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    const offer = ok(await draftOffer(scope));
    for (const [reason, sql, key] of worldChanges) {
      await db.exec('SAVEPOINT world');
      await db.query(sql, [scope[key]]);
      refused(await approveOffer(offer.offer_id), reason, sql);
      await db.exec('ROLLBACK TO world');
    }
    ok(await approveOffer(offer.offer_id));
  }));

test('F9 approval refuses once the tenant has a second live school', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    const offer = ok(await draftOffer(scope));
    // Only the sibling row matters here, not its organisation graph.
    await db.exec('SET LOCAL session_replication_role = replica');
    await db.query(
      "INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,'Second')",
      [scope.tenantId, randomUUID()]
    );
    await db.exec('SET LOCAL session_replication_role = origin');
    refused(await approveOffer(offer.offer_id), 'school_scope_ambiguous');
  }));

test('FR-034 a school is billed for its own learners, not an archived sibling school', () =>
  rolledBack(async () => {
    await allApproved('10000');
    const scope = await school();
    const sibling = { tenantId: scope.tenantId, organizationId: randomUUID() };
    await db.query(
      "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Sibling','school')",
      [sibling.organizationId, sibling.tenantId]
    );
    await db.query(
      "INSERT INTO public.schools(tenant_id,organization_id,name,archived_at) VALUES ($1,$2,'Sibling',now())",
      [sibling.tenantId, sibling.organizationId]
    );
    await enrol(scope, 100);
    // Archiving a school leaves its enrolments open.
    await enrol(sibling, 50);
    const offer = ok(await draftOffer(scope));
    assert.equal(offer.active_students, '100');
    assert.equal(offer.amount_minor, '1000000');
  }));

// F6: guards that were present and had no failing test.
test('F6 a past-dated or invalid draft is refused with a stable reason', () =>
  rolledBack(async () => {
    refused(
      await draftPrice('trial_terms', await at('-1 minute'), terms(10)),
      'effective_in_past'
    );
    refused(await draftPrice('trial_terms', await at('1 day'), terms(0)), 'invalid_payload');
  }));

test('F6 a reused draft key with another kind or payload is refused', () =>
  rolledBack(async () => {
    const effective = await at('1 day');
    const key = randomUUID();
    ok(await draftPrice('trial_terms', effective, terms(10), operatorA, key));
    refused(
      await draftPrice('trial_terms', effective, terms(11), operatorA, key),
      'intent_conflict'
    );
    refused(
      await draftPrice('region_map', effective, terms(10), operatorA, key),
      'intent_conflict'
    );
  }));

test('F6 approve refuses an unknown draft and a draft whose date has passed', () =>
  rolledBack(async () => {
    refused(await approvePrice(randomUUID()), 'not_found');
    const late = await db.query(
      `INSERT INTO public.platform_price_drafts(kind,effective_at,payload,drafted_by,intent_id)
       VALUES ('trial_terms', now() - interval '1 minute', $1::jsonb, $2, $3) RETURNING id`,
      [JSON.stringify(terms(10)), operatorA, randomUUID()]
    );
    refused(await approvePrice(late.rows[0].id), 'effective_in_past');
  }));

test('F6 a scheduled region map or trial terms is not in force', () =>
  rolledBack(async () => {
    const ids = await allApproved();
    await approved('region_map', { KE: 'KENYA' }, await at('1 day'));
    await approved('trial_terms', terms(5), await at('1 day'));
    const current = await inForce();
    assert.equal(current.region_map.id, ids.region_map);
    assert.equal(current.trial_terms.id, ids.trial_terms);
  }));

test('F6 an archived or inactive school gets no offer', () =>
  rolledBack(async () => {
    await allApproved();
    for (const change of ['archived_at=now()', 'is_active=false']) {
      const scope = await school();
      await db.query(`UPDATE public.schools SET ${change} WHERE id=$1`, [scope.schoolId]);
      refused(await draftOffer(scope), 'not_found', change);
    }
  }));

test('F6 a deleted enrolment is not billed', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    await enrol(scope, 80);
    await enrol(scope, 5, 'enrolled', true);
    assert.equal(ok(await draftOffer(scope)).active_students, '80');
  }));

test('F6 an amount beyond the offer column is refused', () =>
  rolledBack(async () => {
    const effective = await at('-1 hour');
    await approved('price_list', prices('10000', '100000000000000'), effective);
    await approved('region_map', regions, effective);
    await approved('trial_terms', terms(30), effective);
    refused(await draftOffer(await school()), 'amount_out_of_range');
  }));

test('F6 stated terms and windows are each refused', () =>
  rolledBack(async () => {
    await allApproved();
    const scope = await school();
    for (const change of [
      { tax_code: '' },
      { tax_code: 'x'.repeat(51) },
      { tax_rate: '1' },
      { terms_ref: 'ab' },
      { entitlements: [] },
    ])
      refused(await draftOffer(scope, change), 'invalid_terms', JSON.stringify(change));
    for (const change of [
      { entitlement_ends_at: (await at('-30 seconds')).toISOString() },
      {
        valid_from: (await at('2 days')).toISOString(),
        entitlement_ends_at: (await at('1 day')).toISOString(),
      },
      {
        valid_from: (await at('-2 days')).toISOString(),
        valid_to: (await at('-1 day')).toISOString(),
      },
    ])
      refused(await draftOffer(scope, change), 'invalid_window', JSON.stringify(change));
  }));

test('F6 approval refuses a superseded region map or trial terms', () =>
  rolledBack(async () => {
    await allApproved();
    const offer = ok(await draftOffer(await school()));
    for (const [kind, payload] of [
      ['region_map', regions],
      ['trial_terms', terms(15)],
    ]) {
      await db.exec('SAVEPOINT superseded');
      await approved(kind, payload, await at('-1 minute'));
      refused(await approveOffer(offer.offer_id), 'price_superseded', kind);
      await db.exec('ROLLBACK TO superseded');
    }
  }));

test('F6 approval refuses a reused key for another offer and an offer that is not a draft', () =>
  rolledBack(async () => {
    await allApproved();
    const first = ok(await draftOffer(await school()));
    const second = ok(await draftOffer(await school()));
    const key = randomUUID();
    ok(await approveOffer(first.offer_id, operatorB, key));
    refused(await approveOffer(second.offer_id, operatorB, key), 'intent_conflict');
    refused(await approveOffer(first.offer_id), 'not_draft');
  }));

test('F6 browser roles read no pricing table and the backend role writes none', async () => {
  const owned = [
    'platform_price_drafts',
    'platform_price_approvals',
    'platform_school_offers',
    'platform_school_offer_approvals',
  ];
  for (const table of owned) {
    for (const role of ['anon', 'authenticated']) {
      const { rows } = await db.query("SELECT has_table_privilege($1,$2,'SELECT') AS allowed", [
        role,
        `public.${table}`,
      ]);
      assert.equal(rows[0].allowed, false, `${role} reads ${table}`);
    }
    for (const privilege of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
      const { rows } = await db.query(
        "SELECT has_table_privilege('service_role',$1,$2) AS allowed",
        [`public.${table}`, privilege]
      );
      assert.equal(rows[0].allowed, false, `service_role ${privilege} ${table}`);
    }
  }
});

test('F6 every pricing function pins its search path and is closed to browser roles', async () => {
  const { rows } = await db.query(
    `SELECT p.proname,
       coalesce(array_to_string(p.proconfig, ','), '') AS config,
       has_function_privilege('anon', p.oid, 'EXECUTE')
         OR has_function_privilege('authenticated', p.oid, 'EXECUTE') AS browser
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname='public' AND (p.proname LIKE 'platform\\_pric%' OR p.proname LIKE 'platform\\_school%')`
  );
  assert.ok(rows.length >= 14, `expected the pricing functions, found ${rows.length}`);
  for (const row of rows) {
    assert.match(row.config, /search_path=pg_catalog/, row.proname);
    assert.equal(row.browser, false, row.proname);
  }
});

// The clock has to move for these two, so they commit. Keep them last.
test('F6 approval refuses an offer whose window has ended since it was drafted', async () => {
  await allApproved();
  const scope = await school();
  const offer = ok(
    await draftOffer(scope, { valid_to: new Date(Date.now() + 1_500).toISOString() })
  );
  await delay(2_000);
  refused(await approveOffer(offer.offer_id), 'invalid_window');
});

test('F2 a corrected version is what billing reads once its time comes', async () => {
  const typo = ok(await draftPrice('price_list', '2126-01-01T00:00:00Z', prices('10000')));
  const mistaken = ok(await approvePrice(typo.id));
  const effective = new Date(Date.now() + 1_500);
  const fix = ok(await draftPrice('price_list', effective, prices('13000')));
  const corrected = ok(await approveNaming(fix.id, [mistaken.version_id]));
  await delay(effective.getTime() - Date.now() + 300);
  assert.equal((await inForce()).price_list.id, corrected.version_id);
});
