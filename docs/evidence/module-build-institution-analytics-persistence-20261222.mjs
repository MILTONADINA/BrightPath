import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { replayChain, actualColumns, expectedColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

// Database contract proof, not a substitute for production Prisma/Postgres integration.
const root = new URL('../../', import.meta.url);
const migrationDir = fileURLToPath(new URL('supabase/migrations/', root));
const uuid = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = uuid(1), school = uuid(2), author = uuid(3), reviewer = uuid(4);

async function insertDraft(db, id, { tenantId = tenant, schoolId = school, base = null } = {}) {
  return db.query(`INSERT INTO participation_definition_drafts
    (id,tenant_id,organization_id,intent_id,created_by,code,inputs,window_days,
     formula_ref,permitted_use,effective_from,effective_to,base_definition_id,reason,evidence_ref,evidence_provenance)
    VALUES ($1,$2,$3,$1,$4,'school-count','["materials_opened"]',7,'raw_count_sum',
     'institution raw count','2027-01-01',NULL,$5,'institution proposal','record-1','school minutes')`,
  [id, tenantId, schoolId, author, base]);
}
async function publish(db, id, version, approver = reviewer) {
  await db.query(`INSERT INTO participation_indicator_definitions
    (id,tenant_id,organization_id,code,version_no,inputs,window_days,formula_ref,permitted_use,approved_by,effective_from,effective_to)
    SELECT id,tenant_id,organization_id,code,$2,inputs,window_days,formula_ref,permitted_use,$3,effective_from,effective_to
    FROM participation_definition_drafts WHERE id=$1 AND tenant_id=$4 AND organization_id=$5`, [id, version, approver, tenant, school]);
  await db.query(`INSERT INTO participation_definition_publications
    (id,tenant_id,organization_id,intent_id,created_by,approved_by,approved_at,reason,evidence_ref,evidence_provenance)
    VALUES ($1,$2,$3,$1,$4,$5,'2026-12-22','reviewed','review-1','institution reviewer record')`,
  [id, tenant, school, author, approver]);
}

test('J117 whole-chain schema, real definition writes, same-scope FKs, append-only evidence and RLS', async () => {
  const { db, files, failures } = await replayChain(migrationDir);
  try {
    assert.deepEqual(failures, [], JSON.stringify(failures));
    console.log(`J117 REPLAY PASS: ${files.length} migrations; zero replay failures`);
    if (process.argv.includes('--mutate-history-guard')) {
      await db.exec(`CREATE OR REPLACE FUNCTION public.participation_definition_history_guard()
        RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$ BEGIN RETURN NULL; END; $$`);
      console.log('J117 MUTATION ACTIVE: append-only database guard removed in disposable PGlite only');
    }
    const expected = expectedColumns(readFileSync(new URL('backend/prisma/schema.prisma', root), 'utf8'));
    const delta = compare({ ...expected, models: expected.models.filter((m) => ['participation_definition_drafts', 'participation_definition_publications'].includes(m.table)) }, await actualColumns(db));
    assert.deepEqual(delta.mismatches, []);
    await db.query(`INSERT INTO tenants(id,name,type,slug,country_code) VALUES($1,'Probe school','school','j117-probe','KE')`, [tenant]);
    await db.query(`WITH org AS (INSERT INTO organizations(id,tenant_id,name,type)
      VALUES($1,$2,'Probe school','school') RETURNING id)
      INSERT INTO schools(tenant_id,organization_id,name) SELECT $2,id,'Probe school' FROM org`, [school, tenant]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM schools WHERE tenant_id=$1 AND organization_id=$2', [tenant, school])).rows[0].n, 1);
    const first = uuid(10), correction = uuid(11), invalid = uuid(12);
    await insertDraft(db, first);
    await db.exec('BEGIN');
    await publish(db, first, 1);
    await db.exec('COMMIT');
    const read = await db.query(`SELECT d.version_no,d.approved_by,p.evidence_provenance FROM participation_indicator_definitions d
      JOIN participation_definition_publications p ON p.id=d.id AND p.tenant_id=d.tenant_id AND p.organization_id=d.organization_id
      WHERE d.id=$1 AND d.tenant_id=$2 AND d.organization_id=$3`, [first, tenant, school]);
    assert.deepEqual(read.rows, [{ version_no: 1, approved_by: reviewer, evidence_provenance: 'institution reviewer record' }]);
    console.log('J117 WRITE PASS: draft, approved definition and provenance receipt persist and read back');
    await insertDraft(db, correction, { base: first });
    await publish(db, correction, 2);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM participation_indicator_definitions WHERE tenant_id=$1 AND organization_id=$2', [tenant, school])).rows[0].n, 2);
    assert.equal((await db.query('SELECT base_definition_id FROM participation_definition_drafts WHERE id=$1', [correction])).rows[0].base_definition_id, first);
    for (const table of ['participation_definition_drafts', 'participation_definition_publications']) {
      for (const sql of [`UPDATE ${table} SET reason='changed' WHERE id='${first}'`, `DELETE FROM ${table} WHERE id='${first}'`, `TRUNCATE ${table} CASCADE`]) {
        await assert.rejects(db.exec(sql), /INDICATOR.DEFINITION.HISTORY_IMMUTABLE/);
      }
    }
    console.log('J117 HISTORY PASS: correction retains prior version; UPDATE DELETE TRUNCATE refused on both new tables');
    await assert.rejects(insertDraft(db, invalid, { tenantId: uuid(99) }), /foreign key/);
    await insertDraft(db, invalid);
    await db.exec('BEGIN');
    await assert.rejects(publish(db, invalid, 3, author), /check constraint/);
    await db.exec('ROLLBACK');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM participation_indicator_definitions WHERE id=$1', [invalid])).rows[0].n, 0);
    console.log('J117 ATOMICITY PASS: self approval rejected; definition insert rolled back; cross-tenant leaf rejected');
    await db.exec('SET ROLE authenticated');
    await assert.rejects(db.query('SELECT * FROM public.participation_definition_drafts'), /permission denied/);
    await assert.rejects(db.query('SELECT * FROM public.participation_definition_publications'), /permission denied/);
    await db.exec('RESET ROLE');
    const rls = await db.query("SELECT relrowsecurity FROM pg_class WHERE relname IN ('participation_definition_drafts','participation_definition_publications')");
    assert.equal(rls.rows.length, 2);
    assert(rls.rows.every((row) => row.relrowsecurity));
    console.log('J117 RLS PASS: both new tables enforce RLS and refuse direct authenticated access');
  } finally { await db.close(); }
});
