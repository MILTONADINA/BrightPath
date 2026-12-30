// Run from the checkout root. Repo-contract tier only: replays the migration
// corpus up to the one before 20261229200700, stores rows of the old JSON shape,
// then applies the migration. Parent rows are stored with replica triggers so
// that only the rows under test need their real columns.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2]);
// Product code is required by literal relative path, so gate [36] can see that
// the suite which runs this file reaches it.
const require = createRequire(import.meta.url);
process.env.TS_NODE_PROJECT = resolve(root, 'backend/tsconfig.json');
require('ts-node/register/transpile-only');
const {
  assertCompetencyPublicationCurrent,
} = require('./tvet-rule-publication.helper.ts');
const NAME = '20261229200700_tvet_typed_publication_and_invalidation_reviews.sql';
const { replayChain } = await import(
  pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'))
);
const migrations = resolve(root, 'supabase/migrations');
const sql = readFileSync(resolve(migrations, NAME), 'utf8');
const { db } = await replayChain(migrations, {
  upTo: '20261229200699_before.sql',
});

const id = (n) => `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [TENANT, SCHOOL, AUTHOR, APPROVER, SOURCE] = [1, 2, 3, 4, 5].map(id);
const DIGEST = 'a'.repeat(64);

const published = (over = {}) => ({
  grading: 'kept',
  publication_digest: DIGEST,
  publication: {
    certification_rule_version_id: SOURCE,
    mapping_evidence_ref: 'mapping-1',
    source_evidence_ref: 'evidence-1',
    author_id: AUTHOR,
    approved_by: APPROVER,
    reason: 'Reviewed source',
    effective_from: '2026-01-01T00:00:00.000Z',
    effective_until: null,
    supersedes: null,
    ...over,
  },
});
const insertRule = (n, definition) =>
  db.query(
    `INSERT INTO public.competency_rule_versions
       (id, tenant_id, organization_id, rule_key, version_no, accreditor_ref,
        definition, approved_by, approved_at)
     VALUES ($1,$2,$3,$4,1,'authority-1',$5::jsonb,$6,now())`,
    [id(n), TENANT, SCHOOL, `rule-${n}`, JSON.stringify(definition), APPROVER],
  );
const insertInvalidation = () =>
  db.query(
    `INSERT INTO public.competency_outcome_invalidations
       (id, tenant_id, organization_id, outcome_id, reason, invalidated_by)
     VALUES ($1,$2,$3,$4,'Disputed',$5)`,
    [id(30), TENANT, SCHOOL, id(31), APPROVER],
  );

await db.exec('SET session_replication_role = replica');
await db.query('INSERT INTO auth.users (id) VALUES ($1)', [AUTHOR]);
await db.query(
  `INSERT INTO public.users (id, email, first_name, last_name)
   VALUES ($1, 'author@example.invalid', 'Test', 'Author')`,
  [AUTHOR],
);
await db.query(
  `INSERT INTO public.certification_rule_versions
     (id, tenant_id, organization_id, programme_id, version_no,
      regulator_authority_version_id, accreditor_vocabulary_version_id,
      composition_rule, source_document_ref, intent_id, intent_digest, created_by)
   VALUES ($1,$2,$3,$4,1,$5,$6,
     '{"operator":"ALL","components":[],"award_term":"a","not_awarded_term":"n"}',
     'source', $7, 'digest', $8)`,
  [SOURCE, TENANT, SCHOOL, id(6), id(7), id(8), id(9), AUTHOR],
);

// Each row that cannot be typed stops the whole migration; nothing changes.
const untypable = [
  ['no certification id', published({ certification_rule_version_id: null })],
  ['author not a uuid', published({ author_id: 'someone' })],
  ['no start date', published({ effective_from: null })],
  ['unreadable start date', published({ effective_from: 'soon' })],
  ['short digest', { ...published(), publication_digest: 'short' }],
  ['approver differs', published({ approved_by: AUTHOR })],
  ['unknown source', published({ certification_rule_version_id: id(99) })],
];
const columnCount = async () =>
  (
    await db.query(
      `SELECT count(*)::int AS n FROM information_schema.columns
       WHERE table_name = 'competency_rule_versions'`,
    )
  ).rows[0].n;
const before = await columnCount();
for (const [label, definition] of untypable) {
  await insertRule(20, definition);
  await db.exec('SET session_replication_role = origin');
  await assert.rejects(db.exec(sql), undefined, label);
  await db.exec('ROLLBACK');
  assert.equal(await columnCount(), before, label);
  await db.exec('SET session_replication_role = replica');
  await db.query('DELETE FROM public.competency_rule_versions');
}
await insertInvalidation();
await db.exec('SET session_replication_role = origin');
await assert.rejects(db.exec(sql), /request digest/, 'invalidation without digest');
await db.exec('ROLLBACK');

// The typable rows: values move to columns, the JSON keeps the three texts.
await db.exec('SET session_replication_role = replica');
await insertRule(21, published());
await insertRule(22, { grading: 'ungoverned' });
await db.query(
  `INSERT INTO public.audit_logs (tenant_id, school_id, user_id, action,
     resource_type, resource_id, changes, status)
   VALUES ($1,$2,$3,'CREATE','competency_outcome_invalidations',$4,$5::jsonb,'success')`,
  [TENANT, SCHOOL, APPROVER, id(30), JSON.stringify({ evidence: { request_digest: DIGEST } })],
);
await db.exec('SET session_replication_role = origin');
await db.exec(sql);
const [typed, plain] = (
  await db.query(
    'SELECT * FROM public.competency_rule_versions ORDER BY id',
  )
).rows;
assert.equal(typed.certification_rule_version_id, SOURCE);
assert.equal(typed.author_id, AUTHOR);
assert.equal(typed.publication_digest, DIGEST);
assert.equal(typed.effective_from.toISOString(), '2026-01-01T00:00:00.000Z');
assert.equal(typed.effective_until, null);
assert.deepEqual(typed.definition, {
  grading: 'kept',
  publication: {
    mapping_evidence_ref: 'mapping-1',
    source_evidence_ref: 'evidence-1',
    reason: 'Reviewed source',
  },
});
assert.equal(plain.publication_digest, null);
// The product's own window check reads the backfilled columns.
assertCompetencyPublicationCurrent(typed, new Date('2026-06-01T00:00:00Z'));
assert.throws(() =>
  assertCompetencyPublicationCurrent(typed, new Date('2025-12-31T00:00:00Z')),
);
assert.equal(
  (await db.query('SELECT request_digest FROM public.competency_outcome_invalidations')).rows[0].request_digest,
  DIGEST,
);
// The keys cannot come back into the JSON, and the link table is closed.
await assert.rejects(
  db.query(
    `UPDATE public.competency_rule_versions SET definition = definition || '{"publication_digest":"x"}' WHERE id = $1`,
    [id(22)],
  ),
);
const security = (
  await db.query(
    `SELECT c.relrowsecurity AS rls,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS browser,
       has_table_privilege('service_role', c.oid, 'UPDATE') AS rewrite
     FROM pg_class c WHERE c.relname = 'competency_invalidation_reviews'`,
  )
).rows[0];
assert.deepEqual(security, { rls: true, browser: false, rewrite: false });
await db.close();
console.log(
  `PASS tvet typed publication: ${untypable.length + 1} untypable rows refused; backfill, closed JSON and closed link table`,
);
