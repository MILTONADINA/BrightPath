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

// Each mutant removes one database guard inside the disposable PGlite only.
const DROP = (table, name) => `ALTER TABLE public.${table} DROP CONSTRAINT ${name}`;
const mutants = {
  'self-approval': DROP('participation_definition_publications', 'participation_definition_publications_check'),
  'leaf-fk': DROP('participation_definition_drafts', 'participation_definition_drafts_leaf'),
  'receipt-scope-fk': DROP('participation_definition_publications', 'participation_definition_publications_draft'),
  'blank-reason': DROP('participation_definition_drafts', 'participation_definition_drafts_reason_check'),
  rls: 'ALTER TABLE public.participation_definition_drafts DISABLE ROW LEVEL SECURITY',
  grant: 'GRANT SELECT ON public.participation_definition_drafts TO authenticated',
};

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
    const mutant = process.argv.find((arg) => arg.startsWith('--mutate='))?.slice('--mutate='.length);
    if (mutant !== undefined) {
      assert(Object.hasOwn(mutants, mutant), `unknown mutant ${mutant}`);
      await db.exec(mutants[mutant]);
      console.log(`J117 MUTATION ACTIVE: ${mutant} removed in disposable PGlite only`);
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
    await assert.rejects(insertDraft(db, invalid, { tenantId: uuid(99) }), /foreign key/, 'cross-tenant draft must be refused');
    const otherSchool = uuid(5);
    await db.query(`WITH org AS (INSERT INTO organizations(id,tenant_id,name,type)
      VALUES($1,$2,'Other school','school') RETURNING id)
      INSERT INTO schools(tenant_id,organization_id,name) SELECT $2,id,'Other school' FROM org`, [otherSchool, tenant]);
    const unreceipted = uuid(13);
    await insertDraft(db, unreceipted);
    await db.query(`INSERT INTO participation_indicator_definitions
      (id,tenant_id,organization_id,code,version_no,inputs,window_days,formula_ref,permitted_use,approved_by,effective_from)
      VALUES ($1,$2,$3,'school-count',9,'["materials_opened"]',7,'raw_count_sum','institution raw count',$4,'2027-01-01')`,
    [unreceipted, tenant, school, reviewer]);
    await assert.rejects(db.query(`INSERT INTO participation_definition_publications
      (id,tenant_id,organization_id,intent_id,created_by,approved_by,approved_at,reason,evidence_ref,evidence_provenance)
      VALUES ($1,$2,$3,$1,$4,$5,'2026-12-22','reviewed','review-1','record')`,
    [unreceipted, tenant, otherSchool, author, reviewer]), /foreign key/, 'cross-school receipt must be refused');
    console.log('J117 SCHOOL PASS: a receipt cannot name another school than its draft');
    await assert.rejects(db.query(`INSERT INTO participation_definition_drafts
      (tenant_id,organization_id,intent_id,created_by,code,inputs,window_days,formula_ref,permitted_use,effective_from,reason,evidence_ref,evidence_provenance)
      VALUES ($1,$2,$3,$4,'c','[]',7,'raw_count_sum','use','2027-01-01','  ','record','minutes')`,
    [tenant, school, uuid(14), author]), /check constraint/, 'blank reason must be refused');
    await insertDraft(db, invalid);
    await db.exec('BEGIN');
    await assert.rejects(publish(db, invalid, 3, author), /check constraint/, 'self approval must be refused');
    await db.exec('ROLLBACK');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM participation_indicator_definitions WHERE id=$1', [invalid])).rows[0].n, 0);
    console.log('J117 ATOMICITY PASS: self approval rejected; definition insert rolled back; cross-tenant leaf rejected');
    // Schema-level hardening also refuses these roles, so read the table grant itself.
    const grants = await db.query(`SELECT r.role, t.name FROM unnest(ARRAY['anon','authenticated']) AS r(role),
      unnest(ARRAY['participation_definition_drafts','participation_definition_publications']) AS t(name)
      WHERE has_table_privilege(r.role, 'public.' || t.name, 'SELECT,INSERT,UPDATE,DELETE')`);
    assert.deepEqual(grants.rows, [], 'direct client roles must hold no table privilege');
    await db.exec('SET ROLE authenticated');
    await assert.rejects(db.query('SELECT * FROM public.participation_definition_drafts'), /permission denied/, 'authenticated must not read drafts');
    await assert.rejects(db.query('SELECT * FROM public.participation_definition_publications'), /permission denied/, 'authenticated must not read receipts');
    await db.exec('RESET ROLE');
    const rls = await db.query("SELECT relrowsecurity FROM pg_class WHERE relname IN ('participation_definition_drafts','participation_definition_publications')");
    assert.equal(rls.rows.length, 2);
    assert(rls.rows.every((row) => row.relrowsecurity), 'row level security must be enabled');
    console.log('J117 RLS PASS: both new tables enforce RLS and refuse direct authenticated access');
    // Observation, not an assertion: the base foreign key carries no school column.
    const crossSchoolBase = await insertDraft(db, uuid(15), { schoolId: otherSchool, base: first }).then(() => 'ACCEPTED', () => 'REFUSED');
    console.log(`J117 OBSERVED: database ${crossSchoolBase} a draft whose base is another school's definition`);
  } finally { await db.close(); }
});
