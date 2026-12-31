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
const { canonicalDigest } = require(join(root, 'backend/src/common/page-consistency.helper.ts'));
const { publishCatalogueVersion } = require(join(root, 'backend/src/platform/catalogue-publication.helper.ts'));
const { stageCatalogueSource, decideCatalogueSource, DatabasePublicationSource } = require(join(root, 'backend/src/platform/catalogue-publication-source.helper.ts'));
const { PriceListPublicationSource } = require(join(root, 'backend/src/platform/catalogue-price-list-source.helper.ts'));
const { projectionFixtures, reviewed, requestFor, NOW, TENANT, SCHOOL } = require(join(root, 'backend/src/platform/catalogue-publication.spec-helper.ts'));
const FILE = '20261229214000_governed_catalogue_publications.sql';
const sibling = '10000000-0000-4000-8000-000000000007';
const otherTenant = '10000000-0000-4000-8000-000000000008';
const siblingLearner = '10000000-0000-4000-8000-000000000009';
const PLATFORM_TABLES = ['governed_catalogue_publications', 'governed_catalogue_sources', 'governed_catalogue_source_decisions'];
const SCHOOL_TABLES = ['governed_school_catalogue_publications', 'governed_school_catalogue_sources', 'governed_school_catalogue_source_decisions'];
const journalOf = s => `governed_${'scope' in s.projection ? 'school_' : ''}catalogue_publications`;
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
    assert.ok(files.includes('20261229214100_governed_catalogue_sources.sql'));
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
      isInstitutionReviewer: async (_tx, school) => school === SCHOOL || school === sibling,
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
            if (/INSERT INTO public\.governed_(school_)?catalogue_publications/.test(sql.text)) throw new Error('injected journal transport failure');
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
      const deniedReview = { isPlatformReviewer: async () => false, isInstitutionReviewer: async () => false };
      await assert.rejects(publish(s, { review: deniedReview }), code('scope' in p ? 'CATALOGUE_NAMED_APPROVER_REQUIRED' : 'CATALOGUE_REVIEWER_REQUIRED'));
      const receipt = await publish(s);
      receipts.push(receipt); sources.push(s);
      assert.deepEqual((await db.query(readers[index])).rows, expected[index]);
      const stored = (await db.query(`SELECT source_digest, author_id, reviewer_id FROM ${journalOf(s)} WHERE id=$1`, [receipt.id])).rows[0];
      assert.equal(stored.source_digest, canonicalDigest(JSON.parse(JSON.stringify(s))));
      assert.notEqual(stored.author_id, stored.reviewer_id);
      assert.deepEqual(await publish(s), receipt); // Lost response: no duplicate write.
      console.log(`PASS: ${jobIds[index]} production creator/readback; independent denial; exact source binding; idempotent replay`);
    }
    assert.equal((await db.query('SELECT count(*)::int AS n FROM governed_catalogue_publications')).rows[0].n, 6);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM governed_school_catalogue_publications WHERE tenant_id=$1 AND organization_id=$2', [TENANT, SCHOOL])).rows[0].n, 2);
    const columns = (await db.query(`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema='public' AND table_name = ANY($1)`, [[...PLATFORM_TABLES, ...SCHOOL_TABLES]])).rows;
    assert.deepEqual(columns.filter(c => c.data_type === 'jsonb' || ['scope_key', 'body', 'source_binding'].includes(c.column_name)), []);
    assert.deepEqual(columns.filter(c => PLATFORM_TABLES.includes(c.table_name) && ['tenant_id', 'organization_id'].includes(c.column_name)), []);
    const scoped = columns.filter(c => SCHOOL_TABLES.includes(c.table_name) && ['tenant_id', 'organization_id'].includes(c.column_name));
    assert.equal(scoped.length, 6);
    assert.ok(scoped.every(c => c.is_nullable === 'NO'));
    // Database guards remain independent of the application port.
    for (const table of ['governed_catalogue_publications', 'governed_school_catalogue_publications']) {
      for (const sql of [`UPDATE ${table} SET reason=reason`, `DELETE FROM ${table}`, `TRUNCATE ${table} CASCADE`])
        await assert.rejects(db.exec(sql), code('23514'));
      const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass`, [`public.${table}`]);
      assert.equal(rls.rows[0].relrowsecurity, true);
      for (const role of ['authenticated', 'anon']) {
        assert.equal((await db.query(`SELECT has_table_privilege($1, $2, 'SELECT') AS allowed`, [role, `public.${table}`])).rows[0].allowed, false);
        await assert.rejects(db.transaction(async pg => { await pg.exec(`SET LOCAL ROLE ${role}`); await pg.query(`SELECT * FROM public.${table}`); }), code('42501'));
      }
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
    const old = (await db.query('SELECT source_digest FROM governed_catalogue_publications WHERE id=$1', [receipts[2].id])).rows[0].source_digest;
    assert.equal(old, canonicalDigest(JSON.parse(JSON.stringify(sources[2]))));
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
    for (const table of [...PLATFORM_TABLES, ...SCHOOL_TABLES].filter(t => !t.endsWith('publications'))) {
      for (const mutation of [`UPDATE public.${table} SET source_ref=source_ref`, `DELETE FROM public.${table}`, `TRUNCATE public.${table} CASCADE`])
        await assert.rejects(db.exec(mutation), code('23514'));
      assert.equal((await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass`, [`public.${table}`])).rows[0].relrowsecurity, true);
    }
    // Each family's CHECK: its own columns present, every other column null.
    const webhook = (extra, value) => db.query(`INSERT INTO public.governed_catalogue_sources(family,source_ref,source_version,author_id,
      catalogue_key,publication_version,provenance_ref,reason,effective_from,effective_to,event_type,schema_version,payload_contract_ref,
      allowed_fields,data_classes,max_payload_bytes${extra ? `,${extra}` : ''})
      VALUES ('webhook_event_types','test-shape-${extra || 'missing'}',1,$1,'k',1,'p','r','2026-01-01','2027-01-01','e','v1','c',
      '{a}','{b}',${value}${extra ? `,'x'` : ''})`, [sources[7].authorId]);
    await assert.rejects(webhook('', 'NULL'), code('23514'));
    await assert.rejects(webhook('provider_operation', '8'), code('23514'));
    await assert.rejects(db.query(`INSERT INTO public.governed_catalogue_source_decisions(family,source_ref,source_version,author_id,
      decision_version,decision,actor_id,review_ref,reason,decided_at)
      SELECT family,source_ref,source_version,author_id,99,'reviewed',author_id,'test-self-review','Refused self review',$1
      FROM public.governed_catalogue_sources WHERE family='webhook_event_types' AND source_ref=$2`, [NOW, sources[7].sourceRef]), code('23514'));
    const tables = [...PLATFORM_TABLES, ...SCHOOL_TABLES];
    const policies = (await db.query(`SELECT tablename, permissive, qual, with_check FROM pg_policies WHERE schemaname='public' AND tablename=ANY($1) ORDER BY tablename`, [tables])).rows;
    assert.deepEqual(policies, tables.sort().map(tablename => ({ tablename, permissive: 'RESTRICTIVE', qual: 'false', with_check: 'false' })));
    for (const table of ['governed_catalogue_sources', 'governed_school_catalogue_sources'])
      await assert.rejects(db.transaction(async pg => {
        await pg.exec(`GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT,INSERT ON public.${table} TO authenticated; SET LOCAL ROLE authenticated`);
        assert.deepEqual((await pg.query(`SELECT * FROM public.${table}`)).rows, []);
        await pg.query(table.includes('school')
          ? `INSERT INTO public.${table}(tenant_id,organization_id,family,source_ref,source_version,author_id,catalogue_key,publication_version,
              provenance_ref,reason,effective_from,effective_to,operation,profile_version,kill_switch_tripped)
              VALUES ('${TENANT}','${SCHOOL}','lms_video_provider_profiles','test-rls-refusal',1,$1,'schedule',1,'p','r','2026-01-01','2027-01-01','schedule',1,false)`
          : `INSERT INTO public.${table}(family,source_ref,source_version,author_id,catalogue_key,publication_version,provenance_ref,reason,
              effective_from,effective_to,event_type,schema_version,payload_contract_ref,allowed_fields,data_classes,max_payload_bytes)
              VALUES ('webhook_event_types','test-rls-refusal',1,$1,'k',1,'p','r','2026-01-01','2027-01-01','e','v1','c','{a}','{b}',8)`,
          [sources[7].authorId]);
      }), code('42501'));
    console.log('PASS: concrete source binding stages, independently reviews and revokes immutable versions; revoked publication retries refuse without rewriting targets');
    console.log('PASS: restrictive deny policies independently block browser reads and inserts even with temporary table grants');
  } finally { await db.close(); }
});
