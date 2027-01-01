import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { latestDecisionsOnGrants } from '../../../backend/src/lms/lms-guardian-decisions.helper.ts';

const [tenant, school, student, guardian, party, material, grant, author, signer, policy, draft, other] =
  Array.from({ length: 12 }, (_, i) => `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);

// Only the columns referenced by the production read and the migration FK.
const schema = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE organizations (tenant_id uuid, id uuid, PRIMARY KEY(tenant_id,id));
  INSERT INTO organizations VALUES ('${tenant}','${school}');
  CREATE TABLE students (tenant_id uuid, organization_id uuid,id uuid,deleted_at timestamptz);
  INSERT INTO students VALUES ('${tenant}','${school}','${student}',NULL);
  CREATE TABLE guardians (tenant_id uuid,id uuid,user_id uuid);
  INSERT INTO guardians VALUES ('${tenant}','${party}','${guardian}');
  CREATE TABLE student_guardians (tenant_id uuid,student_id uuid,guardian_id uuid);
  INSERT INTO student_guardians VALUES ('${tenant}','${student}','${party}');
  CREATE TABLE learner_relationships (tenant_id uuid,organization_id uuid,learner_id uuid,
    party_type text,party_id uuid,purpose text,state text,legacy boolean,proof_ref text,
    effective_from timestamptz,effective_to timestamptz,custody_restriction_ref text);
  INSERT INTO learner_relationships VALUES ('${tenant}','${school}','${student}','guardian',
    '${party}','guardian','active',false,'verified',now(),null,null);
  CREATE TABLE course_materials (tenant_id uuid,organization_id uuid,id uuid,publication_state text,publication_version_no int);
  INSERT INTO course_materials VALUES ('${tenant}','${school}','${material}','published',1);
  CREATE TABLE lms_capability_profile (tenant_id uuid,organization_id uuid,capability text,
    enabled boolean,guardian_reads_enabled boolean,release_profile_version text);
  INSERT INTO lms_capability_profile VALUES ('${tenant}','${school}','materials',true,true,'v1');
  CREATE TABLE lms_material_guardian_grants (tenant_id uuid,organization_id uuid,id uuid,student_id uuid,
    guardian_user_id uuid,material_id uuid,purpose text,release_profile_version text,revoked_at timestamptz);
  INSERT INTO lms_material_guardian_grants VALUES ('${tenant}','${school}','${grant}','${student}',
    '${guardian}','${material}','learning_content','v1',null);`;

const proposed = (id, kind, version, state) => `INSERT INTO lms_access_drafts
  (id,tenant_id,organization_id,operation_id,intent_id,version_no,drafter_id,family,target_kind,state,
   reason,evidence_ref,provenance_ref,effective_from,effective_until,content)
  VALUES ('${id}','${tenant}','${school}','draft','${id}',${version},'${author}',
    'lms_guardian_material','${kind}','${state}','reason','evidence','source',now(),now()+interval '1 day','terms');`;
const common = `tenant_id,organization_id,operation_id,intent_id,version_no,actor_id,requested_by,
  reason,evidence_ref,provenance_ref,effective_from,effective_until,draft_id,state`;
const values = (id, version, state) => `'${tenant}','${school}','publish','${id}',${version},'${signer}',
  '${author}','reason','evidence','source',now(),now()+interval '1 day','${id}','${state}'`;
const decide = (id, version, state) => proposed(id, 'guardian', version, state) + `
  INSERT INTO lms_guardian_grant_decisions (${common},material_id,student_id,guardian_user_id,
    purpose,projection,publication_version,release_profile_version,policy_id,record_ref)
  VALUES (${values(id,version,state)},'${material}','${student}','${guardian}','learning_content',
    'summary',1,'v1','${policy}',${state === 'approved' ? `'${grant}'` : 'NULL'});`;

test('J145: a hold, changed publication or newer withdrawal denies the real grant query', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema);
  for (const name of ['20261230031338_lms_access_decisions','20261230031340_lms_access_drafts']) {
    await db.exec(await readFile(new URL(`../${name}.sql`,import.meta.url),'utf8'));
  }
  const client = {
    async $queryRaw(parts,...args) {
      const sql = parts.reduce((text,part,i) => `${text}$${i}${part}`);
      return (await db.query(sql,args)).rows;
    },
  };
  const candidate = {id:grant,organization_id:school,projection:'content'};
  const read = (scope = tenant) => latestDecisionsOnGrants(client,scope,guardian,[candidate]);
  assert.deepEqual(await read(),[]);
  await db.exec(proposed(policy,'policy',1,'approved') + `
    INSERT INTO lms_access_policy_versions (${common},id,family,policy_text)
    VALUES (${values(policy,1,'approved')},'${policy}','lms_guardian_material','terms');`);
  await db.exec(decide(draft,1,'approved'));
  const allowed = [{...candidate,projection:'summary'}];
  assert.deepEqual(await read(),allowed);
  assert.deepEqual(await read(other),[]);
  await db.exec(`UPDATE course_materials SET publication_version_no=2`);
  assert.deepEqual(await read(),[]);
  await db.exec(`UPDATE course_materials SET publication_version_no=1;
    INSERT INTO learner_relationships SELECT * FROM learner_relationships;
    UPDATE learner_relationships SET state='disputed' WHERE ctid=(SELECT ctid FROM learner_relationships LIMIT 1)`);
  assert.deepEqual(await read(),[]);
  await db.exec(`UPDATE learner_relationships SET state='superseded' WHERE state='disputed'`);
  assert.deepEqual(await read(),allowed);
  await db.exec(decide(other,2,'revoked'));
  assert.deepEqual(await read(),[]);
  await assert.rejects(db.exec('DELETE FROM lms_guardian_grant_decisions'),/APPEND_ONLY/);
});
