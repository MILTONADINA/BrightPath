import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { replayChain, actualColumns, compare, expectedColumns } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
import { readFileSync } from 'node:fs';

// Cross-tree evidence deliberately lives outside backend Jest's mount.
// This runs production publication SQL against the committed whole migration
// chain. Only parent identities are synthetic; no target/journal seed substitutes
// for the product creator, and every projection write uses origin triggers.
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(join(root, 'backend/package.json'));
require('ts-node').register({ project: join(root, 'backend/tsconfig.json'), transpileOnly: true });
const { publishCatalogueVersion } = require(join(root, 'backend/src/platform/catalogue-publication.helper.ts'));
const { stageCatalogueSource, decideCatalogueSource, DatabasePublicationSource } = require(join(root, 'backend/src/platform/catalogue-publication-source.helper.ts'));
const { PriceListPublicationSource } = require(join(root, 'backend/src/platform/catalogue-price-list-source.helper.ts'));
const { projectionFixtures, reviewed, requestFor, NOW, TENANT, SCHOOL } = require(join(root, 'backend/src/platform/catalogue-publication.spec-helper.ts'));
const FILE = '20261230013500_governed_catalogue_publications.sql';
const sibling = '10000000-0000-4000-8000-000000000007';
const otherTenant = '10000000-0000-4000-8000-000000000008';
const siblingLearner = '10000000-0000-4000-8000-000000000009';
const jobIds = ['J091', 'J135', 'J138', 'J192', 'J193', 'J194', 'J195', 'J197'];

function sqlPort(db) {
  return {
    $queryRaw: async sql => (await db.query(sql.text, sql.values)).rows,
    $executeRaw: async sql => (await db.query(sql.text, sql.values)).affectedRows ?? 0,
  };
}
function code(expected) {
  return error => error?.response?.code === expected || error?.code === expected;
}

test('whole-chain production publication writes, history, denial, rollback and retry', { timeout: 300_000 }, async () => {
  const { db, files, failures } = await replayChain(join(root, 'supabase/migrations'));
  try {
    assert.ok(files.includes(FILE));
    assert.ok(files.includes('20261230013600_governed_catalogue_sources.sql'));
    assert.deepEqual(failures, []);
    const drift = compare(expectedColumns(readFileSync(join(root, 'backend/prisma/schema.prisma'), 'utf8')), await actualColumns(db));
    assert.deepEqual(drift.mismatches, []);
    console.log(`PASS: whole-chain replay ${files.length} migrations; zero failures and zero Prisma column drift`);
    // Parent-only setup follows clinic_visit_erasure_restriction.test.mjs:74-80.
    await db.exec('SET session_replication_role = replica');
    try {
      await db.query(`INSERT INTO tenants(id, name, type, slug, country_code) VALUES ($1,'Test institution','school','catalogue-test','KE'),
        ($2,'Other test institution','school','catalogue-other','KE')`, [TENANT, otherTenant]);
      await db.query(`INSERT INTO organizations(id, tenant_id, name, type) VALUES
        ($1,$2,'Test school','school'), ($3,$2,'Sibling school','school')`, [SCHOOL, TENANT, sibling]);
      // The mapping fixtures' subjects: one learner of each school.
      await db.query(`INSERT INTO students(id, tenant_id, organization_id, admission_number, first_name, last_name) VALUES
        ('10000000-0000-4000-8000-000000000006',$1,$2,'ADM-1','Test','Learner'), ($3,$1,$4,'ADM-2','Sibling','Learner')`,
        [TENANT, SCHOOL, siblingLearner, sibling]);
      await db.query(`INSERT INTO plan_definitions(name, tier, monthly_price, yearly_price) VALUES ('Reviewed test plan','test-tier',1,12)`);
    } finally { await db.exec('SET session_replication_role = origin'); }
    const receipts = [];
    const sources = [];
    const review = {
      isPlatformReviewer: async () => true,
      isNamedApprover: async (_tx, school) => school === SCHOOL || school === sibling,
    };
    const databaseSource = new DatabasePublicationSource();
    async function prepare(s) {
      if (s.projection.family === 'plan_entitlements' || s.projection.family === 'entitlement_operation_maps') return;
      const { reviewerId: _reviewer, reviewedAt: _at, reviewRef: _ref, state: _state, ...draft } = s;
      await db.transaction(async pg => {
        const tx = sqlPort(pg);
        const staged = await stageCatalogueSource(tx, s.authorId, draft, review);
        assert.deepEqual(await stageCatalogueSource(tx, s.authorId, draft, review), staged);
        const request = { ...requestFor(s), actorId: s.reviewerId, decision: 'reviewed', reviewRef: s.reviewRef, reason: 'Reviewed source' };
        await assert.rejects(decideCatalogueSource(tx, { ...request, actorId: s.authorId }, review, NOW), code('CATALOGUE_SEPARATION_REQUIRED'));
        const decision = await decideCatalogueSource(tx, request, review, NOW);
        assert.deepEqual(await decideCatalogueSource(tx, request, review, NOW), decision);
      });
      s.reviewedAt = NOW;
    }
    async function publish(s, options = {}) {
      return db.transaction(async pg => {
        const tx = sqlPort(pg);
        if (options.failJournal) {
          const base = tx.$queryRaw;
          tx.$queryRaw = sql => {
            if (sql.text.includes('INSERT INTO public.governed_catalogue_publications')) throw new Error('injected journal transport failure');
            return base(sql);
          };
        }
        const source = s.projection.family === 'plan_entitlements' || s.projection.family === 'entitlement_operation_maps'
          ? new PriceListPublicationSource({ loadApprovedProjection: async (arrivedTx, arrivedRequest) => {
            assert.equal(arrivedTx, tx); assert.deepEqual(arrivedRequest, requestFor(s)); return s;
          } }) : databaseSource;
        return publishCatalogueVersion(tx, requestFor(s), source, options.review ?? review, NOW);
      });
    }
    const readers = [
      `SELECT feature_key, is_enabled, limit_value FROM plan_entitlements WHERE plan_tier='test-tier' ORDER BY feature_key`,
      `SELECT map_version, entitlement_key, operation_id, state FROM entitlement_operation_maps WHERE map_version=1`,
      `SELECT provider_operation, contract_version, enabled FROM provider_operation_contracts WHERE provider_operation='test.payment'`,
      `SELECT tenant_id, organization_id, operation, profile_version, provider_ref, account_ref FROM lms_video_provider_profiles WHERE tenant_id='${TENANT}' AND organization_id='${SCHOOL}'`,
      `SELECT connection, kind, legal_owner, evidence FROM exchange_connections WHERE connection='test-exchange'`,
      `SELECT connection, version, status, certification_status FROM exchange_schema_versions WHERE connection='test-exchange'`,
      `SELECT tenant_id, organization_id, internal_id, external_id, provenance FROM identifier_mappings WHERE tenant_id='${TENANT}' AND organization_id='${SCHOOL}'`,
      `SELECT event_type, schema_version, allowed_fields, data_classes, approved_by FROM webhook_event_types WHERE event_type='test.changed.v1'`,
    ];
    const expected = [
      [{ feature_key: 'reports', is_enabled: false, limit_value: null }, { feature_key: 'student_limit', is_enabled: true, limit_value: 4 }],
      [{ map_version: 1, entitlement_key: 'reports', operation_id: 'REPORT_CREATE', state: 'approved' }],
      [{ provider_operation: 'test.payment', contract_version: 1, enabled: false }],
      [{ tenant_id: TENANT, organization_id: SCHOOL, operation: 'schedule', profile_version: 1, provider_ref: null, account_ref: null }],
      [{ connection: 'test-exchange', kind: 'government_exam', legal_owner: 'test-owner', evidence: {
        certification_ref: 'test-certification', schema_authority_ref: 'test-schema-authority',
        correction_contract_ref: 'test-corrections', disclosure_contract_ref: 'test-disclosure' } }],
      [{ connection: 'test-exchange', version: 'v1', status: 'draft', certification_status: 'sandbox' }],
      [{ tenant_id: TENANT, organization_id: SCHOOL, internal_id: '10000000-0000-4000-8000-000000000006', external_id: 'test-external-1', provenance: 'test-registry' }],
      [{ event_type: 'test.changed.v1', schema_version: 'v1', allowed_fields: ['resource_ref'], data_classes: ['reference'], approved_by: '10000000-0000-4000-8000-000000000002' }],
    ];
    for (const [index, p] of projectionFixtures().entries()) {
      if (p.family === 'exchange_schema_versions') p.connectionPublicationId = receipts[4].id;
      const s = reviewed(p);
      await prepare(s);
      const deniedReview = { isPlatformReviewer: async () => false, isNamedApprover: async () => false };
      await assert.rejects(publish(s, { review: deniedReview }), code('scope' in p ? 'CATALOGUE_NAMED_APPROVER_REQUIRED' : 'CATALOGUE_REVIEWER_REQUIRED'));
      const receipt = await publish(s);
      receipts.push(receipt); sources.push(s);
      assert.deepEqual((await db.query(readers[index])).rows, expected[index]);
      const stored = (await db.query(`SELECT source_binding, author_id, reviewer_id FROM governed_catalogue_publications WHERE id=$1`, [receipt.id])).rows[0];
      assert.deepEqual(stored.source_binding, JSON.parse(JSON.stringify(s)));
      assert.notEqual(stored.author_id, stored.reviewer_id);
      assert.deepEqual(await publish(s), receipt); // Lost response: no duplicate write.
      console.log(`PASS: ${jobIds[index]} production creator/readback; independent denial; exact source binding; idempotent replay`);
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM governed_catalogue_publications')).rows[0].n, 8);
    // Database guards remain independent of the application port.
    for (const sql of [
      'UPDATE governed_catalogue_publications SET reason=reason',
      'DELETE FROM governed_catalogue_publications',
      'TRUNCATE governed_catalogue_publications',
    ]) await assert.rejects(db.exec(sql), code('23514'));
    const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid='public.governed_catalogue_publications'::regclass`);
    assert.equal(rls.rows[0].relrowsecurity, true);
    for (const role of ['authenticated', 'anon']) {
      assert.equal((await db.query(`SELECT has_table_privilege($1, 'public.governed_catalogue_publications', 'SELECT') AS allowed`, [role])).rows[0].allowed, false);
      await assert.rejects(db.transaction(async pg => { await pg.exec(`SET LOCAL ROLE ${role}`); await pg.query('SELECT * FROM public.governed_catalogue_publications'); }), code('42501'));
    }
    console.log('PASS: publication history denies UPDATE DELETE TRUNCATE; RLS enabled; browser roles denied');

    // An audit/journal failure rolls back the actual target write as well.
    const rollback = structuredClone(sources[2]);
    rollback.projection.providerOperation = 'test.rollback'; rollback.catalogueKey = 'test.rollback'; rollback.sourceRef = 'test-rollback';
    await prepare(rollback);
    await assert.rejects(publish(rollback, { failJournal: true }), /injected journal transport failure/);
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM provider_operation_contracts WHERE provider_operation='test.rollback'`)).rows[0].n, 0);
    const recovered = await publish(rollback);
    assert.equal(recovered.target_ref, 'provider_operation_contracts:test.rollback:1');
    console.log('PASS: journal failure rolls back real target INSERT; retry commits one retained result');

    // A second reviewed contract version appends, never changes receipts on N.
    const next = structuredClone(sources[2]);
    next.sourceVersion = 2; next.publicationVersion = 2; next.supersedesId = receipts[2].id;
    next.projection.contractVersion = 2; next.projection.payloadMaxBytes = 9;
    await prepare(next);
    await publish(next);
    assert.deepEqual((await db.query(`SELECT contract_version, payload_max_bytes, enabled FROM provider_operation_contracts WHERE provider_operation='test.payment' ORDER BY contract_version`)).rows,
      [{ contract_version: 1, payload_max_bytes: 8, enabled: false }, { contract_version: 2, payload_max_bytes: 9, enabled: false }]);
    const old = (await db.query('SELECT source_binding FROM governed_catalogue_publications WHERE id=$1', [receipts[2].id])).rows[0].source_binding;
    assert.deepEqual(old, JSON.parse(JSON.stringify(sources[2])));
    console.log('PASS: linked contract correction appends version 2 and preserves version 1; both remain disabled');

    // New non-overlapping mapping periods append. A sibling-school collision
    // still meets the existing tenant/connection-wide exclusion, not a narrowed key.
    const overlap = structuredClone(sources[6]);
    overlap.sourceRef = 'test-overlap'; overlap.projection.scope.organizationId = sibling;
    await prepare(overlap);
    await assert.rejects(publish(overlap), code('CATALOGUE_INTERNAL_RECORD_REQUIRED'));
    const external = structuredClone(sources[6]);
    external.sourceRef = 'test-overlap-external'; external.projection.scope.organizationId = sibling;
    external.projection.internalId = siblingLearner; external.catalogueKey = `test-exchange:${siblingLearner}`;
    await prepare(external);
    await assert.rejects(publish(external), code('23P01'));
    const mapping = structuredClone(sources[6]);
    mapping.sourceVersion = 2; mapping.publicationVersion = 2; mapping.supersedesId = receipts[6].id;
    mapping.projection.effectiveFrom = '2027-01-01'; mapping.projection.effectiveTo = '2027-01-31';
    await prepare(mapping);
    await publish(mapping);
    const periods = (await db.query(`SELECT version_no, effective_from::text, effective_to::text FROM identifier_mappings WHERE tenant_id=$1 AND organization_id=$2 ORDER BY version_no`, [TENANT, SCHOOL])).rows;
    assert.deepEqual(periods, [{ version_no: 1, effective_from: '2026-12-01', effective_to: '2026-12-31' }, { version_no: 2, effective_from: '2027-01-01', effective_to: '2027-01-31' }]);
    console.log('PASS: fresh mapping correction appends non-overlapping periods; sibling-school overlap refused by original exclusion');

    const wrongScope = structuredClone(sources[3]);
    wrongScope.sourceRef = 'test-wrong-scope'; wrongScope.projection.scope.tenantId = otherTenant;
    await assert.rejects(prepare(wrongScope), code('23503'));
    console.log('PASS: mismatched tenant and school rejected by real composite FK with no publication fact');

    for (const index of [0, 1]) {
      const replacement = structuredClone(sources[index]);
      replacement.sourceVersion = 2; replacement.publicationVersion = 2; replacement.supersedesId = receipts[index].id;
      if (replacement.projection.family === 'entitlement_operation_maps') replacement.projection.mapVersion = 1;
      await assert.rejects(publish(replacement));
      assert.deepEqual((await db.query(readers[index])).rows, expected[index]);
    }
    console.log('PASS: existing commercial projections and prior operation maps are not rewritten');
    const mapNext = structuredClone(sources[1]);
    mapNext.sourceVersion = 2; mapNext.publicationVersion = 2; mapNext.supersedesId = receipts[1].id;
    mapNext.projection.mapVersion = 2;
    await publish(mapNext);
    assert.deepEqual((await db.query(readers[1])).rows, expected[1]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM entitlement_operation_maps WHERE map_version=2')).rows[0].n, 1);
    console.log('PASS: new complete approved map version appends; existing suspensions can remain pinned to version 1');

    const revoke = { ...requestFor(sources[7]), actorId: sources[7].reviewerId, decision: 'revoked', reviewRef: 'test-revocation', reason: 'Source withdrawn' };
    await db.transaction(pg => decideCatalogueSource(sqlPort(pg), revoke, review, NOW));
    await assert.rejects(publish(sources[7]), code('CATALOGUE_SOURCE_UNAVAILABLE'));
    assert.deepEqual((await db.query(readers[7])).rows, expected[7]);
    for (const table of ['governed_catalogue_sources', 'governed_catalogue_source_decisions']) {
      for (const mutation of [`UPDATE public.${table} SET source_ref=source_ref`, `DELETE FROM public.${table}`, `TRUNCATE public.${table} CASCADE`])
        await assert.rejects(db.exec(mutation), code('23514'));
      assert.equal((await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass`, [`public.${table}`])).rows[0].relrowsecurity, true);
    }
    await assert.rejects(db.query(`INSERT INTO public.governed_catalogue_sources(family,source_ref,source_version,author_id,scope_key,body)
      VALUES ('webhook_event_types','test-malformed-source',1,$1,'platform','{}'::jsonb)`, [sources[7].authorId]), code('23514'));
    await assert.rejects(db.query(`INSERT INTO public.governed_catalogue_source_decisions(family,source_ref,source_version,author_id,scope_key,
      decision_version,decision,actor_id,review_ref,reason,decided_at)
      SELECT family,source_ref,source_version,author_id,scope_key,99,'reviewed',author_id,'test-self-review','Refused self review',$1
      FROM public.governed_catalogue_sources WHERE family='webhook_event_types' AND source_ref=$2`, [NOW, sources[7].sourceRef]), code('23514'));
    const tables = ['governed_catalogue_publications', 'governed_catalogue_sources', 'governed_catalogue_source_decisions'];
    const policies = (await db.query(`SELECT tablename, permissive, qual, with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1) ORDER BY tablename`, [tables])).rows;
    assert.deepEqual(policies, tables.sort().map(tablename => ({ tablename, permissive: 'RESTRICTIVE', qual: 'false', with_check: 'false' })));
    await assert.rejects(db.transaction(async pg => {
      await pg.exec('GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT,INSERT ON public.governed_catalogue_sources TO authenticated; SET LOCAL ROLE authenticated');
      assert.deepEqual((await pg.query('SELECT * FROM public.governed_catalogue_sources')).rows, []);
      const body = { ...sources[7], sourceRef: 'test-rls-refusal' };
      await pg.query(`INSERT INTO public.governed_catalogue_sources(family,source_ref,source_version,author_id,scope_key,body)
        VALUES ('webhook_event_types','test-rls-refusal',1,$1,'platform',$2::jsonb)`, [body.authorId, JSON.stringify(body)]);
    }), code('42501'));
    console.log('PASS: concrete source binding stages, independently reviews and revokes immutable versions; revoked publication retries refuse without rewriting targets');
    console.log('PASS: restrictive deny policies independently block browser reads and inserts even with temporary table grants');
  } finally { await db.close(); }
});
