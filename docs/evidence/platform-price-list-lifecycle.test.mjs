// Host-only proof of FR-031..FR-034 (not a Jest spec: it reads the migrations).
// The whole chain is replayed into PGlite, served over the PostgreSQL wire, and
// the real services (ours and the existing activation path) run over a real
// Prisma client. Prices below are synthetic test values entered through the
// two-operator lifecycle; nothing is seeded by this file into a price table.
// Run: TSX_TSCONFIG_PATH=backend/tsconfig.json node --import tsx --test \
//   --test-concurrency=1 docs/evidence/platform-price-list-lifecycle.test.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import {
  replayChain,
  expectedColumns,
  actualColumns,
  compare,
} from '../../scripts/lib/pglite-whole-chain-replay.mjs';
import listModule from '../../backend/src/platform-pricing/price-list.service.ts';
import offerModule from '../../backend/src/platform-pricing/school-offer.service.ts';
import readerModule from '../../backend/src/platform-pricing/approved-price.reader.ts';
import authorityModule from '../../backend/src/platform-pricing/price-list-authority.ts';
import activationModule from '../../backend/src/tenancy-lifecycle/subscription-activation.service.ts';
import choicesModule from '../../backend/src/tenancy-lifecycle/activation-offers.service.ts';
import catalogueModule from '../../backend/src/tenancy-lifecycle/commercial-offer.service.ts';

const backendRequire = createRequire(new URL('../../backend/package.json', import.meta.url));
const viaPrisma = createRequire(backendRequire.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const { PrismaClient } = backendRequire('@prisma/client');
const { PrismaPg } = backendRequire('@prisma/adapter-pg');
const { Pool } = backendRequire('pg');

const newTables = [
  'platform_price_drafts',
  'platform_price_approvals',
  'platform_school_offers',
  'platform_school_offer_approvals',
];
const operatorA = randomUUID();
const operatorB = randomUUID();
const outsider = randomUUID();
let db, server, pool, prisma, list, offers, reader, activation, choices, kenya;

const refused = (code, reason) => (error) => {
  assert.equal(error.code, code, error.message);
  if (reason) assert.equal(error.details?.reason, reason);
  return true;
};
const UNAVAILABLE = 'SAAS.OFFER.UNAVAILABLE';
const CONFLICT = 'SAAS.OFFER.APPROVAL_CONFLICT';
const INTENT = 'LIFECYCLE.INTENT.CONFLICT';
const NOT_GRANTED = 'LIFECYCLE.OPERATION.NOT_GRANTED';

const payloads = {
  price_list: {
    KENYA: price('KES', 'term', '12345', '700000'),
    AFRICA: price('USD', 'term', '91', '6100'),
    WORLD: price('USD', 'month', '210', '11000'),
  },
  region_map: { KE: 'KENYA', UG: 'AFRICA', FR: 'WORLD' },
  trial_terms: { length_days: 14, sms_allowance: 5 },
};
function price(currency, period, unit_minor, minimum_minor) {
  return {
    currency,
    period,
    unit_minor,
    minimum_minor,
    prepaid: true,
    all_modules: true,
    setup_fee_minor: '0',
    sms_pricing: 'at_cost',
  };
}
const draftInput = (kind, payload, effective, intent = randomUUID()) => ({
  kind,
  effective_at: effective.toISOString(),
  intent_id: intent,
  ...(kind === 'price_list' ? { prices: payload } : {}),
  ...(kind === 'region_map' ? { countries: payload } : {}),
  ...(kind === 'trial_terms' ? { terms: payload } : {}),
});
const offerInput = (intent = randomUUID()) => ({
  valid_from: new Date(Date.now() - 60_000).toISOString(),
  valid_to: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  entitlement_ends_at: new Date(Date.now() + 120 * 86_400_000).toISOString(),
  tax_code: 'TEST-TAX',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS-1',
  intent_id: intent,
});

async function operator(id, granted) {
  await db.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [id, `${id}@test.invalid`]);
  await db.query(
    "INSERT INTO public.profiles(id,status) VALUES ($1,'active') ON CONFLICT (id) DO UPDATE SET status='active'",
    [id]
  );
  // audit_logs.user_id references public.users.
  await db.query(
    "INSERT INTO public.users(id,email,first_name,last_name,updated_at) VALUES ($1,$2,'Test','Operator',now()) ON CONFLICT (id) DO NOTHING",
    [id, `${id}@test.invalid`]
  );
  if (!granted) return;
  await db.query(
    `INSERT INTO public.access_grants(scope_kind,principal_id,operations,effective_from,status,granted_by,
       intent_id,request_digest,grant_key,role)
     VALUES ('PLATFORM',$1,ARRAY['BP-SAAS-ACTIVATE-001'],now() - interval '1 day','ACTIVE',$5,$2,$3,$4,'platform_operator')`,
    [id, randomUUID(), 'a'.repeat(64), randomUUID().replaceAll('-', '').padEnd(64, '0'), randomUUID()]
  );
}
// An organization and its school profile commit together (ADR-006).
async function school(tx, tenantId, name, parentId = null) {
  const organizationId = randomUUID();
  await tx.query(
    "INSERT INTO public.organizations(id,tenant_id,name,type,parent_organization_id) VALUES ($1,$2,$3,'school',$4)",
    [organizationId, tenantId, name, parentId]
  );
  const { rows } = await tx.query(
    'INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,$3) RETURNING id',
    [tenantId, organizationId, name]
  );
  return { tenantId, schoolId: rows[0].id, organizationId };
}
async function tenant(country, currency, type = 'school') {
  const tenantId = randomUUID();
  await db.query(
    "INSERT INTO public.tenants(id,name,type,slug,country_code,currency) VALUES ($1,'Test',$4,$1::uuid::text,$2,$3)",
    [tenantId, country, currency, type]
  );
  return db.transaction(async (tx) => {
    if (type === 'school') return school(tx, tenantId, 'Test school');
    const rootId = randomUUID();
    await tx.query(
      "INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Group','group')",
      [rootId, tenantId]
    );
    const first = await school(tx, tenantId, 'First leaf', rootId);
    await school(tx, tenantId, 'Second leaf', rootId);
    return first;
  });
}
// Enrolment rows without the academic graph above them: only the columns the
// student count reads matter here.
async function enrol(scope, studentStatus) {
  await db.exec('SET session_replication_role = replica');
  try {
    const studentId = randomUUID();
    await db.query(
      'INSERT INTO public.students(id,tenant_id,organization_id,admission_number,first_name,last_name,deleted_at) VALUES ($1,$2,$3,$1::uuid::text,$4,$4,$5)',
      [studentId, scope.tenantId, scope.organizationId, 'T', studentStatus === 'deleted' ? new Date() : null]
    );
    for (let i = 0; i < (studentStatus === 'two_enrolments' ? 2 : 1); i += 1) {
      await db.query(
        'INSERT INTO public.student_enrollments(tenant_id,student_id,academic_year_id,grade_level_id,class_section_id,status,enrollment_date) VALUES ($1,$2,$3,$4,$5,$6,current_date)',
        [scope.tenantId, studentId, randomUUID(), randomUUID(), randomUUID(), studentStatus === 'withdrawn' ? 'withdrawn' : 'enrolled']
      );
    }
  } finally {
    await db.exec('SET session_replication_role = origin');
  }
}

before(async () => {
  const replay = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)));
  db = replay.db;
  assert.deepEqual(replay.failures, []);
  const expected = expectedColumns(
    readFileSync(new URL('../../backend/prisma/schema.prisma', import.meta.url), 'utf8')
  );
  assert.deepEqual(compare(expected, await actualColumns(db)).mismatches, []);
  assert.equal(expected.models.filter((m) => newTables.includes(m.table)).length, 4);
  console.log(`PERSISTENCE: whole chain replayed ${replay.files.length} migrations; failures=0`);
  await db.exec("SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';");
  await applyMutation();
  await operator(operatorA, true);
  await operator(operatorB, true);
  await operator(outsider, false);
  kenya = await tenant('KE', 'KES');
  server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
  await server.start();
  const port = Number(String(server.getServerConn()).split(':').pop());
  pool = new Pool({ host: '127.0.0.1', port, database: 'postgres', user: 'postgres', max: 1 });
  prisma = new PrismaClient({ adapter: new PrismaPg(pool, { schema: 'public' }) });
  const authority = new authorityModule.OperatorGrantPriceListAuthority(prisma);
  reader = new readerModule.ApprovedPriceReader(prisma);
  list = new listModule.PriceListService(prisma, reader, authority);
  offers = new offerModule.SchoolOfferService(prisma, authority);
  activation = new activationModule.SubscriptionActivationService(prisma, {
    verify: async () => 'conclusive_paid',
    expectedMerchantRef: () => null,
  });
  choices = new choicesModule.ActivationOffersService(prisma);
});
after(async () => {
  await prisma?.$disconnect();
  await pool?.end();
  await server?.stop();
  await db?.close();
});

// The newest version of each kind, approved or not.
const newest = (table, payload) =>
  `(SELECT jsonb_build_object('id',id,'version',version,'effective_at',effective_at,'tax',NULL,'${payload}',public.platform_pricing_payload(t))
     FROM public.${table} t WHERE effective_at <= now() ORDER BY version DESC LIMIT 1)`;
const anyVersion = `prices := jsonb_build_object('price_list', ${newest('platform_price_list_versions', 'prices')},
  'region_map', ${newest('platform_region_map_versions', 'countries')},
  'trial_terms', ${newest('platform_trial_term_versions', 'terms')});`;

// PRICE_LIST_MUTATION edits one function or constraint of the DISPOSABLE
// database only; no migration file is changed. A target that is absent fails.
async function applyMutation() {
  const name = process.env.PRICE_LIST_MUTATION;
  if (!name) return;
  const edits = {
    reader_takes_draft_publication: [
      'platform_price_in_force()',
      "FROM public.platform_price_list_versions v JOIN public.platform_price_approvals a ON a.kind = 'price_list' AND a.version_id = v.id",
      'FROM public.platform_price_list_versions v',
    ],
    reader_takes_newest: [
      'platform_price_in_force()',
      "a.version_id = v.id\n      WHERE v.effective_at <= now() ORDER BY v.version DESC LIMIT 1),\n    'region_map'",
      "a.version_id = v.id\n      ORDER BY v.version DESC LIMIT 1),\n    'region_map'",
    ],
    self_approval: ['platform_price_approve(uuid,uuid,text,uuid[])', 'draft.drafted_by = p_actor', 'false'],
    draft_key_ignored: ['platform_price_draft(text,timestamptz,jsonb,uuid,text)', 'WHERE intent_id = p_intent;', 'WHERE false;'],
    draft_key_loose: ['platform_price_draft(text,timestamptz,jsonb,uuid,text)', 'prior.drafted_by <> p_actor OR', 'false AND'],
    approve_key_loose: ['platform_price_approve(uuid,uuid,text,uuid[])', 'prior.draft_id <> p_draft OR prior.approved_by <> p_actor', 'false'],
    offer_self_approval: ['platform_school_offer_approve(uuid,uuid,text)', 'link.drafted_by = p_actor OR offer.authored_by = p_actor', 'false'],
    offer_superseded: ['platform_school_offer_approve(uuid,uuid,text)', 'IF (prices->\'price_list\'->>\'id\')::uuid <> link.price_list_version_id', 'IF false'],
    offer_group_tenant: ['platform_school_offer_draft(uuid,uuid,text,jsonb)', 'AND o.archived_at IS NULL) THEN', 'AND false) THEN'],
    offer_currency: ['platform_school_offer_draft(uuid,uuid,text,jsonb)', "tenant.currency IS DISTINCT FROM price->>'currency'", 'false'],
    offer_minimum: ['platform_school_offer_draft(uuid,uuid,text,jsonb)', "greatest((price->>'unit_minor')::numeric * students, (price->>'minimum_minor')::numeric)", "(price->>'unit_minor')::numeric * students"],
    offer_counts_withdrawn: ['platform_school_offer_draft(uuid,uuid,text,jsonb)', "AND e.status IN ('enrolled','active')", ''],
    // The public read is approval-only since FR-033, so this reads the tables.
    offer_no_approved: ['platform_school_offer_draft(uuid,uuid,text,jsonb)', 'prices := public.platform_price_in_force();', anyVersion],
  };
  const statements = {
    second_person_constraint: 'ALTER TABLE public.platform_price_approvals DROP CONSTRAINT platform_price_approvals_second_person',
    drafts_rewritable: 'DROP TRIGGER pricing_no_rewrite ON public.platform_price_drafts',
    school_offers_rewritable: 'DROP TRIGGER pricing_no_rewrite ON public.platform_school_offers',
    offer_approvals_truncatable: 'DROP TRIGGER pricing_no_truncate ON public.platform_school_offer_approvals',
    browser_reads_offers: 'GRANT SELECT ON public.platform_school_offers TO authenticated',
    browser_runs_approve: 'GRANT EXECUTE ON FUNCTION public.platform_price_approve(uuid,uuid,text) TO authenticated',
    offer_approval_unguarded: 'DROP TRIGGER platform_school_offer_approval_guard ON public.commercial_offers',
  };
  if (statements[name]) {
    await db.exec(statements[name]);
  } else {
    const [signature, from, to] = edits[name];
    const { rows } = await db.query('SELECT pg_get_functiondef($1::regprocedure) AS d', [`public.${signature}`]);
    assert.ok(rows[0].d.includes(from), `mutation target missing: ${name}`);
    await db.exec(rows[0].d.replace(from, to));
  }
  console.log(`MUTATION_APPLIED: ${name}`);
}

const versions = () =>
  db
    .query('SELECT (SELECT count(*) FROM public.platform_price_drafts)::int AS drafts, (SELECT count(*) FROM public.platform_price_approvals)::int AS approvals')
    .then((r) => r.rows[0]);

test('with no approved version nothing is in force, the reader refuses and no school offer can be created', async () => {
  const published = await db.query('SELECT count(*)::int AS n FROM public.platform_price_list_versions WHERE effective_at <= now()');
  assert.ok(published.rows[0].n >= 1, 'the unapproved practice seed is present and effective');
  assert.deepEqual(await list.inForce(operatorA), {
    status: 'unavailable',
    price_list: null,
    region_map: null,
    trial_terms: null,
  });
  await assert.rejects(reader.require(), refused(UNAVAILABLE, 'no_approved_price_version'));
  await assert.rejects(
    offers.draft(operatorA, kenya.schoolId, offerInput()),
    refused(UNAVAILABLE, 'no_approved_price_version')
  );
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.commercial_offers')).rows[0].n, 0);
  // The activation side of the same state: nothing to choose, nothing to activate.
  assert.deepEqual((await choices.listForActivation(kenya.tenantId)).items, []);
  await assert.rejects(
    activation.activate(kenya.tenantId, operatorA, {
      offer_id: randomUUID(),
      offer_version: 1,
      terms_digest: '0'.repeat(64),
      intent_id: randomUUID(),
      evidence_ref: 'TEST-EVIDENCE',
    }),
    refused(UNAVAILABLE, 'missing')
  );
});

test('a principal without a live platform operator grant cannot draft, approve, list or offer', async () => {
  const soon = new Date(Date.now() + 60_000);
  await assert.rejects(list.draft(outsider, draftInput('trial_terms', payloads.trial_terms, soon)), refused(NOT_GRANTED));
  await assert.rejects(list.approve(outsider, randomUUID(), randomUUID()), refused(NOT_GRANTED));
  await assert.rejects(list.list(outsider, { kind: 'trial_terms' }), refused(NOT_GRANTED));
  await assert.rejects(list.inForce(outsider), refused(NOT_GRANTED));
  await assert.rejects(offers.draft(outsider, kenya.schoolId, offerInput()), refused(NOT_GRANTED));
  await assert.rejects(offers.approve(outsider, randomUUID(), randomUUID()), refused(NOT_GRANTED));
  assert.deepEqual(await versions(), { drafts: 0, approvals: 0 });
});

test('draft then second-operator approval: each write applies once and the drafter cannot approve', async () => {
  // Wide enough for three drafts and approvals on a loaded machine.
  const effective = new Date(Date.now() + 8_000);
  const ids = {};
  for (const [kind, payload] of Object.entries(payloads)) {
    const input = draftInput(kind, payload, effective);
    const draft = await list.draft(operatorA, input);
    assert.equal(draft.state, 'draft');
    assert.equal(draft.drafted_by, operatorA);
    assert.deepEqual(await list.draft(operatorA, input), draft, 'exact replay returns the first draft');
    await assert.rejects(list.draft(operatorB, input), refused(INTENT));
    await assert.rejects(
      list.draft(operatorA, { ...input, effective_at: new Date(effective.getTime() + 1000).toISOString() }),
      refused(INTENT)
    );
    await assert.rejects(list.approve(operatorA, draft.id, randomUUID()), refused(CONFLICT, 'same_person'));
    const intent = randomUUID();
    const approved = await list.approve(operatorB, draft.id, intent);
    assert.equal(approved.state, 'approved');
    assert.equal(approved.approved_by, operatorB);
    assert.deepEqual(await list.approve(operatorB, draft.id, intent), approved, 'exact replay');
    await assert.rejects(list.approve(operatorA, draft.id, intent), refused(INTENT));
    await assert.rejects(list.approve(operatorB, draft.id, randomUUID()), refused(CONFLICT, 'already_approved'));
    ids[kind] = draft.id;
    const fact = await db.query(
      'SELECT published_by FROM public.platform_pricing_publications WHERE kind = $1 AND version_id = $2',
      [kind, approved.version_id]
    );
    assert.deepEqual(fact.rows, [{ published_by: operatorB }], 'the publication fact names the approver');
  }
  assert.deepEqual(await versions(), { drafts: 3, approvals: 3 });
  assert.equal((await list.inForce(operatorA)).status, 'unavailable', 'approved but not yet effective');
  await delay(effective.getTime() - Date.now() + 300);
  const current = await reader.require();
  assert.equal(current.price_list.prices.KENYA.unit_minor, '12345');
  assert.equal(current.trial_terms.terms.length_days, 14);
  await assert.rejects(
    db.query('INSERT INTO public.platform_price_approvals(draft_id,drafted_by,approved_by,intent_id,kind,version_id) VALUES ($1,$2,$2,$3,$4,$5)', [
      ids.price_list,
      operatorA,
      randomUUID(),
      'region_map',
      randomUUID(),
    ]),
    /platform_price_approvals_second_person|duplicate key/
  );
});

test('the database itself refuses a same-person approval row', async () => {
  const draft = await list.draft(operatorA, draftInput('trial_terms', { length_days: 9, sms_allowance: 1 }, new Date(Date.now() + 86_400_000)));
  await assert.rejects(
    db.query("INSERT INTO public.platform_price_approvals(draft_id,drafted_by,approved_by,intent_id,kind,version_id) VALUES ($1,$2,$2,$3,'trial_terms',$4)", [
      draft.id,
      operatorA,
      randomUUID(),
      randomUUID(),
    ]),
    /platform_price_approvals_second_person/
  );
});

test('the service passes the named scheduled versions to the database and reports the ones not named', async () => {
  const day = 86_400_000;
  const draftTerms = (days, at) =>
    list.draft(operatorA, draftInput('trial_terms', { length_days: days, sms_allowance: 1 }, new Date(Date.now() + at)));
  const scheduled = await list.approve(operatorB, (await draftTerms(21, 3 * day)).id, randomUUID());
  const correction = await draftTerms(22, 2 * day);
  await assert.rejects(list.approve(operatorB, correction.id, randomUUID()), (error) => {
    refused(CONFLICT, 'supersedes_not_stated')(error);
    assert.deepEqual(error.details.would_supersede, [scheduled.version_id]);
    return true;
  });
  const approved = await list.approve(operatorB, correction.id, randomUUID(), [scheduled.version_id]);
  assert.equal(approved.state, 'approved');
  const { items } = await list.list(operatorA, { kind: 'trial_terms', limit: 100 });
  assert.equal(items.find((item) => item.version_id === scheduled.version_id).state, 'superseded');
});

test('a school offer is priced from the approved version, needs a second operator and is what activation reads', async () => {
  for (const status of ['enrolled', 'enrolled', 'two_enrolments', 'withdrawn', 'deleted']) await enrol(kenya, status);
  for (let i = 0; i < 57; i += 1) await enrol(kenya, 'enrolled');
  const input = offerInput();
  const draft = await offers.draft(operatorA, kenya.schoolId, input);
  // 60 distinct active students x 12345 = 740700, above the 700000 minimum.
  assert.equal(draft.active_students, '60');
  assert.equal(draft.amount_minor, '740700');
  assert.equal(draft.price_amount, '7407.00');
  assert.equal(draft.currency, 'KES');
  assert.equal(draft.billing_period, 'term');
  assert.equal(draft.state, 'draft');
  assert.deepEqual(await offers.draft(operatorA, kenya.schoolId, input), draft, 'exact replay');
  await assert.rejects(offers.draft(operatorA, kenya.schoolId, { ...input, terms_ref: 'OTHER-TERMS' }), refused(INTENT));
  assert.deepEqual((await choices.listForActivation(kenya.tenantId)).items, [], 'a draft is not a choice');
  await assert.rejects(
    activation.activate(kenya.tenantId, operatorA, {
      offer_id: draft.offer_id,
      offer_version: 1,
      terms_digest: '0'.repeat(64),
      intent_id: randomUUID(),
      evidence_ref: 'TEST-EVIDENCE',
    }),
    refused(UNAVAILABLE, 'unapproved')
  );
  await assert.rejects(offers.approve(operatorA, draft.offer_id, randomUUID()), refused(CONFLICT, 'same_person'));
  const intent = randomUUID();
  const approved = await offers.approve(operatorB, draft.offer_id, intent);
  assert.equal(approved.state, 'approved');
  assert.deepEqual(await offers.approve(operatorB, draft.offer_id, intent), approved, 'exact replay');
  const { items } = await choices.listForActivation(kenya.tenantId);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, draft.offer_id);
  // Another tenant neither sees nor activates this school's offer.
  const other = await tenant('KE', 'KES');
  assert.deepEqual((await choices.listForActivation(other.tenantId)).items, []);
  await assert.rejects(
    activation.activate(other.tenantId, operatorA, {
      offer_id: items[0].id,
      offer_version: items[0].version,
      terms_digest: items[0].terms_digest,
      intent_id: randomUUID(),
      evidence_ref: 'TEST-EVIDENCE',
    }),
    refused(UNAVAILABLE, 'missing')
  );
  const terms = await activation.activate(kenya.tenantId, operatorA, {
    offer_id: items[0].id,
    offer_version: items[0].version,
    terms_digest: items[0].terms_digest,
    intent_id: randomUUID(),
    evidence_ref: 'TEST-EVIDENCE',
  });
  assert.equal(terms.state, 'active');
  assert.equal(terms.subscription.status, 'active');
  const audit = await db.query(
    "SELECT action FROM public.audit_logs WHERE tenant_id = $1 AND resource_id = $2 ORDER BY action",
    [kenya.tenantId, draft.offer_id]
  );
  assert.deepEqual(audit.rows.map((r) => r.action), ['PLATFORM_SCHOOL_OFFER_APPROVE', 'PLATFORM_SCHOOL_OFFER_DRAFT']);
});

test('a school below the minimum is offered the minimum', async () => {
  const small = await tenant('KE', 'KES');
  await enrol(small, 'enrolled');
  const draft = await offers.draft(operatorA, small.schoolId, offerInput());
  assert.equal(draft.amount_minor, '700000');
  assert.equal(draft.price_amount, '7000.00');
});

test('refusals: unknown school, group tenant, currency mismatch, unmapped country and stated terms', async () => {
  await assert.rejects(offers.draft(operatorA, randomUUID(), offerInput()), refused('RESOURCE.NOT_FOUND'));
  const group = await tenant('KE', 'KES', 'school_group');
  await assert.rejects(offers.draft(operatorA, group.schoolId, offerInput()), refused(UNAVAILABLE, 'school_scope_ambiguous'));
  const shillings = await tenant('UG', 'UGX');
  await assert.rejects(offers.draft(operatorA, shillings.schoolId, offerInput()), refused(UNAVAILABLE, 'currency_mismatch'));
  const unmapped = await tenant('GH', 'USD');
  await assert.rejects(offers.draft(operatorA, unmapped.schoolId, offerInput()), refused(UNAVAILABLE, 'country_unpriced'));
  const plain = await tenant('KE', 'KES');
  await assert.rejects(
    offers.draft(operatorA, plain.schoolId, { ...offerInput(), valid_to: new Date(Date.now() - 1000).toISOString() }),
    refused('VALIDATION.FIELD_INVALID', 'invalid_window')
  );
  await assert.rejects(
    offers.draft(operatorA, plain.schoolId, { ...offerInput(), tax_rate: '1.0' }),
    refused('VALIDATION.FIELD_INVALID', 'invalid_terms')
  );
});

test('a newer unapproved or not yet effective version is never read, and supersession refuses a stale offer', async () => {
  const stale = await tenant('KE', 'KES');
  const staleDraft = await offers.draft(operatorA, stale.schoolId, offerInput());
  const soon = new Date(Date.now() + 3_000);
  await db.query("SELECT public.platform_pricing_publish('price_list',$1,$2::jsonb,'unapproved-actor')", [
    soon,
    JSON.stringify({ ...payloads.price_list, KENYA: price('KES', 'term', '99999', '999999') }),
  ]);
  await delay(soon.getTime() - Date.now() + 300);
  assert.equal((await reader.require()).price_list.prices.KENYA.unit_minor, '12345', 'unapproved publication');
  const next = new Date(Date.now() + 5_000);
  const second = await list.draft(operatorB, draftInput('price_list', { ...payloads.price_list, KENYA: price('KES', 'term', '13000', '700000') }, next));
  await list.approve(operatorA, second.id, randomUUID());
  assert.equal((await reader.require()).price_list.prices.KENYA.unit_minor, '12345', 'not yet effective');
  await delay(next.getTime() - Date.now() + 300);
  assert.equal((await reader.require()).price_list.prices.KENYA.unit_minor, '13000');
  await assert.rejects(offers.approve(operatorB, staleDraft.offer_id, randomUUID()), refused(CONFLICT, 'price_superseded'));
});

test('the list is keyset paginated and bounded; unapproved publications are marked', async () => {
  const first = await list.list(operatorA, { kind: 'price_list', limit: 1 });
  assert.equal(first.items.length, 1);
  assert.ok(first.next_cursor);
  const rest = await list.list(operatorA, { kind: 'price_list', cursor: first.next_cursor, limit: 100 });
  assert.equal(rest.next_cursor, null);
  const all = [...first.items, ...rest.items];
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
  assert.deepEqual(all.map((i) => i.state).sort(), ['approved', 'approved', 'unapproved', 'unapproved']);
  for (let i = 0; i < 101; i += 1) {
    await db.query('INSERT INTO public.platform_price_drafts(kind,effective_at,kenya_countries,africa_countries,world_countries,drafted_by,intent_id) VALUES ($1,$2,$3,$4,$5,$6,$7)', [
      'region_map',
      new Date(Date.now() + 86_400_000),
      ['KE'],
      ['UG'],
      ['FR'],
      operatorA,
      randomUUID(),
    ]);
  }
  const capped = await list.list(operatorA, { kind: 'region_map', limit: 5000 });
  assert.equal(capped.items.length, 100);
  assert.ok(capped.next_cursor);
});

test('drafts, approvals and school offers are append-only and closed to browser roles', async () => {
  for (const table of newTables) {
    const held = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
    assert.ok(held.rows[0].n > 0, `row triggers need a row: ${table}`);
    const column = table.startsWith('platform_school') ? 'intent_id' : 'drafted_by';
    await assert.rejects(db.query(`UPDATE public.${table} SET ${column} = ${column}`), /immutable/, table);
    await assert.rejects(db.query(`DELETE FROM public.${table}`), /immutable/, table);
    await assert.rejects(db.query(`TRUNCATE public.${table} CASCADE`), /immutable/, table);
    const { rows } = await db.query(
      `SELECT c.relrowsecurity AS rls,
        has_table_privilege('authenticated', c.oid, 'SELECT') AS browser_read,
        has_table_privilege('service_role', c.oid, 'INSERT') AS backend_insert
       FROM pg_class c WHERE c.oid = $1::regclass`,
      [`public.${table}`]
    );
    assert.deepEqual(rows[0], { rls: true, browser_read: false, backend_insert: false }, table);
  }
  const { rows } = await db.query(
    `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND (p.proname LIKE 'platform_price%' OR p.proname LIKE 'platform_school%')
       AND p.proname NOT LIKE 'platform_pricing%'
       AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))`
  );
  assert.deepEqual(rows, []);
});

// Last in the file: the socket server can also drop the connection that
// follows a raised database error, and no later test depends on it.
test('the existing catalogue approval cannot approve a price list offer', async () => {
  const scope = await tenant('KE', 'KES');
  const draft = await offers.draft(operatorA, scope.schoolId, offerInput());
  const catalogue = new catalogueModule.CommercialOfferService(prisma);
  const attempt = () =>
    catalogue.approve(operatorB, draft.offer_id).then(
      () => 'approved',
      (error) => String(error.message)
    );
  // The in-process socket server can drop the connection instead of relaying a
  // database error; only that case is asked again. An approval never is.
  let outcome = await attempt();
  for (let i = 0; i < 3 && outcome.includes('Connection terminated'); i += 1) outcome = await attempt();
  assert.match(outcome, /approved only through the price list approval/);
  const { rows } = await db.query('SELECT state, approved_by FROM public.commercial_offers WHERE id = $1', [draft.offer_id]);
  assert.deepEqual(rows, [{ state: 'draft', approved_by: null }]);
});
