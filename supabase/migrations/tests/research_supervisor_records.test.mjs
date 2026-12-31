import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

async function asReplica(db, fn) {
  await db.exec('SET session_replication_role = replica');
  try { return await fn(); } finally { await db.exec('SET session_replication_role = origin'); }
}

/** A tenant and one school, written without FK/trigger enforcement (parents only). */
async function tenantWithSchool(db, staff, project) {
  const tenant = randomUUID();
  const organization = randomUUID();
  await asReplica(db, async () => {
    const cols = async (table) => (await db.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`, [table])).rows;
    const insert = async (table, values) => {
      const row = { ...values };
      for (const c of await cols(table)) {
        if (Object.hasOwn(row, c.column_name)) continue;
        row[c.column_name] = c.data_type === 'uuid' ? randomUUID() : 'x';
      }
      const keys = Object.keys(row);
      await db.query(
        `INSERT INTO public.${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
        keys.map((k) => row[k]),
      );
    };
    await insert('tenants', { id: tenant, slug: `fixture-${tenant}` });
    await insert('organizations', { id: organization, tenant_id: tenant, type: 'school' });
    await insert('staff', { id: staff, tenant_id: tenant, organization_id: organization, gender: 'male' });
    await insert('research_projects', { id: project, tenant_id: tenant, supervisor_id: staff, research_type: 'thesis' });
  });
  return { tenant, organization };
}

test('FR-033/034: full-chain qualification, approval, assignment, ending and conflict writes', async () => {
  const { db, failures } = await replayChain(fileURLToPath(new URL('../', import.meta.url)));
  try {
    // Match by suffix so landing-time renumbering cannot hide a failed migration.
    assert.deepEqual(failures.filter(({ file }) => /_research_(governance_decisions|governance_out_of_ledger_endings|policy_publication_events)\.sql$/.test(file)), []);
    const staff = randomUUID();
    const project = randomUUID();
    const { tenant, organization } = await tenantWithSchool(db, staff, project);
    const scope = [tenant, organization, staff];
    const { rows: [draft] } = await db.query(`INSERT INTO research_qualification_drafts
      (tenant_id, organization_id, staff_id, drafted_by, code, valid_from)
      VALUES ($1,$2,$3,gen_random_uuid(),'PHD',now()-interval '1 day') RETURNING id`, scope);
    assert.equal((await db.query('SELECT id FROM staff_research_qualifications WHERE id=$1', [draft.id])).rows.length, 0);
    await db.query(`INSERT INTO staff_research_qualifications
      (id,tenant_id,organization_id,staff_id,code,valid_from)
      SELECT id,tenant_id,organization_id,staff_id,code,valid_from FROM research_qualification_drafts WHERE id=$1`, [draft.id]);
    const { rows: [assignment] } = await db.query(`INSERT INTO supervisor_assignments
      (tenant_id,organization_id,supervisor_id,project_id,role,valid_from,rule_version,proposal_version,recorded_by,intent_id,intent_digest)
      VALUES ($1,$2,$3,$4,'supervisor',now()-interval '1 hour',1,1,gen_random_uuid(),gen_random_uuid(),repeat('a',64)) RETURNING id`, [...scope, project]);
    assert.equal((await db.query('UPDATE supervisor_assignments SET valid_to=now() WHERE id=$1 RETURNING id', [assignment.id])).rows.length, 1);
    assert.equal((await db.query('UPDATE staff_research_qualifications SET valid_to=now() WHERE id=$1 RETURNING id', [draft.id])).rows.length, 1);
    await db.query(`INSERT INTO supervisor_conflict_declarations (tenant_id,organization_id,staff_id,person_id)
      VALUES ($1,$2,$3,gen_random_uuid())`,scope);
  } finally { await db.close(); }
});
