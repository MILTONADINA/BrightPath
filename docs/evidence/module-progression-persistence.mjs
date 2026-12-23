// J165 local persistence proof; never connects to a server. Run from the repo root.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const { db, failures, files } = await replayChain(resolve('supabase/migrations'));
try {
  assert.deepEqual(failures, [], 'the complete migration chain must replay');
  console.log(`PASS J165 whole-chain replay: ${files.length} migrations, zero failures`);
  const drift = compare(expectedColumns(readFileSync(resolve('backend/prisma/schema.prisma'), 'utf8')), await actualColumns(db));
  assert.deepEqual(drift.mismatches, []);
  console.log('PASS J165 Prisma scalar columns match the replayed migration chain');
  const tenant = randomUUID(); const school = randomUUID();
  const actor = randomUUID(); const issuer = randomUUID(); const namer = randomUUID();
  await db.query(`INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Policy proof', 'school', $2, 'KE')`, [tenant, `policy-${tenant}`]);
  await db.transaction(async (tx) => {
    await tx.query(`INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ($1,$2,'Policy school','school')`, [school, tenant]);
    await tx.query(`INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES ($1,$2,'Policy school','k12','secondary')`, [tenant, school]);
  });
  await db.query(`INSERT INTO auth.users (id) VALUES ($1),($2),($3)`, [actor, issuer, namer]);
  for (const [index, id] of [actor, issuer, namer].entries()) {
    await db.query(`INSERT INTO public.users (id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,'Policy','Proof')`, [id, tenant, `policy-${index}@example.invalid`]);
  }
  const grantColumns = `tenant_id, organization_id, principal_id, scope_kind, role, operations, effective_from, effective_to, status, granted_by, intent_id, request_digest, grant_key, parent_grant_id`;
  const digest = '0'.repeat(64);
  const record = { reason_ref: 'school/decision-reason-1', evidence_ref: 'school/recorded-evidence-1', provenance_ref: 'school/evidence-source-1' };
  const grantRecord = JSON.stringify(record);
  const parent = randomUUID();
  await db.query(`INSERT INTO public.access_grants (id, ${grantColumns}) VALUES ($1,$2,$3,$4,'SCHOOL',NULL,ARRAY['progression.policy.approver.issue'],'2020-01-01','2040-01-01','ACTIVE',$5,$6,$7,$7,NULL)`, [parent, tenant, school, issuer, namer, randomUUID(), digest]);
  const intent = randomUUID();
  const grant = (await db.query(`INSERT INTO public.access_grants (${grantColumns}) VALUES ($1,$2,$3,'SCHOOL',NULL,ARRAY['progression.policy.approve'],'2020-01-01','2040-01-01','ACTIVE',$4,$5,$6,$6,$7) RETURNING id`, [tenant, school, actor, issuer, intent, digest, parent])).rows[0].id;
  await db.query(`INSERT INTO public.access_grant_events (tenant_id,organization_id,grant_id,kind,to_version,effective_at,actor_id,intent_id,request_digest,reason) VALUES ($1,$2,$3,'ISSUED',1,'2020-01-01',$4,$5,$6,$7)`, [tenant, school, grant, issuer, intent, digest, grantRecord]);
  const issued = (await db.query(`SELECT reason FROM public.access_grant_events WHERE tenant_id=$1 AND organization_id=$2 AND grant_id=$3`, [tenant, school, grant])).rows[0];
  assert.deepEqual(JSON.parse(issued.reason), record);
  await assert.rejects(db.query(`UPDATE public.access_grant_events SET reason='changed' WHERE tenant_id=$1 AND organization_id=$2 AND grant_id=$3`, [tenant, school, grant]), /append.only/);
  console.log('PASS J165 school-named approval grant and ISSUED event persist');
  const draft = async (version, from) => (await db.query(`INSERT INTO public.progression_policy_versions (tenant_id,organization_id,version,programme_type,status,effective_from,rule_ref,required_evidence,notice_ref,appeal_ref) VALUES ($1,$2,$3,'school_level','draft',$4,'school/rule-v1','["results"]','school/notice','school/appeal') RETURNING id`, [tenant, school, version, from])).rows[0].id;
  const v1 = await draft(1, '2026-01-01');
  const approve = (id) => db.query(`UPDATE public.progression_policy_versions SET status='approved', approved_by=$1 WHERE tenant_id=$2 AND organization_id=$3 AND id=$4`, [actor, tenant, school, id]);
  await db.exec('BEGIN');
  await approve(v1);
  const policyRecord = { ...record, effective_from: '2026-01-01', effective_to: null };
  await db.query(`INSERT INTO public.audit_logs (tenant_id,school_id,user_id,action,resource_type,resource_id,changes,status) VALUES ($1,$2,$3,'progression.policy.approved','ProgressionPolicyVersion',$4,$5,'success')`, [tenant, school, actor, v1, JSON.stringify(policyRecord)]);
  await db.query(`INSERT INTO public.progression_policy_intents (tenant_id,organization_id,actor_id,intent_id,operation,request_digest,version_id) VALUES ($1,$2,$3,$4,'approve',$5,$6)`, [tenant, school, actor, randomUUID(), digest, v1]);
  await db.exec('COMMIT');
  const v2 = await draft(2, '2027-01-01');
  await assert.rejects(approve(v2), /conflicting key|exclusion constraint/);
  await db.query(`UPDATE public.progression_policy_versions SET status='superseded',effective_to='2027-01-01' WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, [tenant, school, v1]);
  await approve(v2);
  await assert.rejects(db.query(`UPDATE public.progression_policy_versions SET rule_ref='changed' WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, [tenant, school, v2]), /policy_immutable/);
  await assert.rejects(db.query(`UPDATE public.progression_policy_intents SET answered_effective_to='2030-01-01' WHERE tenant_id=$1 AND organization_id=$2`, [tenant, school]), /append_only/);
  const historical = (await db.query(`SELECT status,effective_to::text FROM public.progression_policy_versions WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, [tenant, school, v1])).rows[0];
  assert.deepEqual(historical, { status: 'superseded', effective_to: '2027-01-01' });
  // The intent holds typed facts only: the approved version and the interval end
  // it answered, which the later supersession of that version does not move.
  const kept = (await db.query(`SELECT actor_id,operation,version_id,answered_effective_to,result FROM public.progression_policy_intents WHERE tenant_id=$1 AND organization_id=$2 AND operation='approve'`, [tenant, school])).rows[0];
  assert.deepEqual(kept, { actor_id: actor, operation: 'approve', version_id: v1, answered_effective_to: null, result: null });
  const audited = (await db.query(`SELECT changes FROM public.audit_logs WHERE tenant_id=$1 AND school_id=$2 AND resource_id=$3 AND action='progression.policy.approved'`, [tenant, school, v1])).rows[0];
  assert.deepEqual(audited.changes, policyRecord);
  console.log('PASS J165 append-only school reason/evidence provenance persists in grant events, the approval audit and typed policy intents');
  console.log('PASS J165 draft/approval/supersession, atomic audit-intent writes, overlap and immutability refusals persist');
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query(`SELECT * FROM public.progression_policy_intents WHERE tenant_id=$1 AND organization_id=$2`, [tenant, school]), /permission denied/);
  await db.exec('RESET ROLE');
  console.log('PASS J165 direct authenticated policy-intent access refused');
} finally { await db.close(); }
