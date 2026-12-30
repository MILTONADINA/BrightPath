// J165 wave n local persistence proof of the recorded drafter; never connects to
// a server. Run from the repo root. An optional argument replays the chain only
// up to that migration file, which is how the failing run is produced.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const { db, failures, files } = await replayChain(resolve('supabase/migrations'), { upTo: process.argv[2] });
try {
  assert.deepEqual(failures, [], 'the complete migration chain must replay');
  console.log(`PASS J165 whole-chain replay: ${files.length} migrations, zero failures`);
  const drift = compare(expectedColumns(readFileSync(resolve('backend/prisma/schema.prisma'), 'utf8')), await actualColumns(db));
  assert.deepEqual(drift.mismatches, []);
  console.log('PASS J165 Prisma scalar columns match the replayed migration chain');
  const tenant = randomUUID(); const school = randomUUID();
  const drafter = randomUUID(); const approver = randomUUID();
  await db.query(`INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Policy proof', 'school', $2, 'KE')`, [tenant, `policy-${tenant}`]);
  await db.transaction(async (tx) => {
    await tx.query(`INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ($1,$2,'Policy school','school')`, [school, tenant]);
    await tx.query(`INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES ($1,$2,'Policy school','k12','secondary')`, [tenant, school]);
  });
  const draft = async (version, from, by) => (await db.query(`INSERT INTO public.progression_policy_versions (tenant_id,organization_id,version,programme_type,status,effective_from,rule_ref,required_evidence,notice_ref,appeal_ref,drafted_by) VALUES ($1,$2,$3,'school_level','draft',$4,'school/rule-v1','["results"]','school/notice','school/appeal',$5) RETURNING id`, [tenant, school, version, from, by])).rows[0].id;
  const set = (id, assignment, value) => db.query(`UPDATE public.progression_policy_versions SET ${assignment} WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, value === undefined ? [tenant, school, id] : [tenant, school, id, value]);
  const approve = (id, by) => set(id, `status='approved', approved_by=$4`, by);
  const v1 = await draft(1, '2026-01-01', drafter);
  await assert.rejects(approve(v1, drafter), /progression_policy_drafter_not_approver/);
  console.log('PASS J165 the database refuses an approver equal to the recorded drafter');
  await assert.rejects(set(v1, `drafted_by=$4`, approver), /policy_immutable/);
  await assert.rejects(set(v1, `drafted_by=NULL`), /policy_immutable/);
  await assert.rejects(set(v1, `drafted_by=$4, status='approved'`, approver), /policy_immutable/);
  console.log('PASS J165 the recorded drafter cannot be rewritten or cleared');
  await approve(v1, approver);
  await assert.rejects(set(v1, `drafted_by=$4`, approver), /policy_immutable/);
  await set(v1, `status='superseded', effective_to='2027-01-01'`);
  const row = (await db.query(`SELECT status, drafted_by, approved_by FROM public.progression_policy_versions WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, [tenant, school, v1])).rows[0];
  assert.deepEqual(row, { status: 'superseded', drafted_by: drafter, approved_by: approver });
  console.log('PASS J165 a second person approves; supersession keeps drafter and approver');
  const security = (await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid='public.progression_policy_versions'::regclass`)).rows[0];
  assert.equal(security.relrowsecurity, true);
  console.log('PASS J165 row security remains enabled on the policy versions');
} finally { await db.close(); }
