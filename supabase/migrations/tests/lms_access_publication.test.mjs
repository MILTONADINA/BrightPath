import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const require = createRequire(new URL('../../../backend/package.json', import.meta.url));
require('ts-node').register({
  transpileOnly: true,
  project: fileURLToPath(new URL('../../../backend/tsconfig.json', import.meta.url)),
});
const { LmsAccessDecisions } = require('./src/lms/access-grants/access-decisions.service.ts');
const { accessPage } = require('./src/lms/access-grants/access-page.ts');
const { latestDecisionsOnGrants } = require('./src/lms/lms-guardian-decisions.helper.ts');
const { assertAccommodationPartition } = require('./src/lms/lms-accommodation-partition.helper.ts');
const { Prisma } = require('@prisma/client');
const [tenantId, schoolId, userId, reviewer, studentId] = Array.from(
  { length: 5 },
  (_, i) => `10000000-0000-4000-8000-00000000000${i + 1}`
);
const actor = { tenantId, schoolId, userId, family: 'lms.accommodations' };
const approver = { ...actor, userId: reviewer };
const input = {
  intentId: 'draft-1',
  target: 'policy',
  state: 'approved',
  content: 'terms',
  reason: 'reason',
  evidence: 'evidence',
  provenance: 'source',
  from: '2020-01-01T00:00:00Z',
  until: '2100-01-01T00:00:00Z',
};

test('J146: policy, exact review, retry and partition withdrawal with both migrations', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE organizations(tenant_id uuid,id uuid,PRIMARY KEY(tenant_id,id));
    INSERT INTO organizations VALUES ('${tenantId}','${schoolId}');
    CREATE TABLE lms_accommodation_partitions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid, organization_id uuid,owner_ref uuid,version_no int,payload jsonb);`);
  for (const name of ['20261230024900_lms_access_decisions', '20261230025000_lms_access_drafts']) {
    await db.exec(await readFile(new URL(`../${name}.sql`, import.meta.url), 'utf8'));
  }
  function adapter(client) {
    const raw = async (query, ...args) => {
      const sql = Array.isArray(query) ? Prisma.sql(query, ...args) : query;
      return (await client.query(sql.text, sql.values)).rows;
    };
    return {
      $queryRaw: raw,
      $executeRaw: raw,
      students: {
        findFirst: ({ where }) => (where.id === studentId ? { profile_id: null } : null),
      },
      course_materials: { findFirst: () => ({ class_id: 'class' }) },
      student_enrollments: { findFirst: () => ({}) },
      lms_capability_profile: { findFirst: () => ({}) },
      lms_material_guardian_grants: {
        findFirst: () => null,
        create: async ({ data: d }) =>
          (
            await raw`INSERT INTO lms_material_guardian_grants(tenant_id,organization_id,student_id,guardian_user_id,material_id,projection,purpose,release_profile_version)
          VALUES (${d.tenant_id},${d.organization_id},${d.student_id},${d.guardian_user_id},${d.material_id},${d.projection},${d.purpose},${d.release_profile_version}) RETURNING id`
          )[0],
      },
      lms_accommodation_partitions: {
        create: async ({ data: d }) =>
          (
            await raw`INSERT INTO lms_accommodation_partitions(tenant_id,organization_id,owner_ref,version_no,payload)
          VALUES (${d.tenant_id},${d.organization_id},${d.owner_ref},${d.version_no},${JSON.stringify(d.payload)}) RETURNING id`
          )[0],
        findFirst: async ({ where: w }) =>
          (
            await raw`SELECT id FROM lms_accommodation_partitions WHERE tenant_id=${w.tenant_id} AND organization_id=${w.organization_id} AND id=${w.id}`
          )[0],
      },
    };
  }
  let live = true;
  const service = new LmsAccessDecisions(
    { $transaction: (fn) => db.transaction((tx) => fn(adapter(tx))) },
    { isNamedApprover: () => live }
  );
  const first = await service.draft(actor, input);
  assert.deepEqual(await service.draft(actor, input), first);
  await assert.rejects(
    service.draft(actor, { ...input, reason: 'different' }),
    (e) => e.response.code === 'LMS.ACCESS.INTENT_CONFLICT'
  );
  const next = await service.draft(actor, { ...input, intentId: 'draft-2' });
  const publish = (draftId, intentId) => service.publish(approver, { draftId, intentId });
  await assert.rejects(
    publish(first.id, 'publish-1'),
    (e) => e.response.code === 'LMS.ACCESS.BASE_VERSION_STALE'
  );
  const policy = await publish(next.id, 'publish-2');
  assert.deepEqual(await publish(next.id, 'publish-2'), policy);
  live = false;
  await assert.rejects(publish(next.id, 'publish-2'), (e) => e.provenNoEffect === true);
  live = true;
  const tx = adapter(db);
  assert.equal((await accessPage(tx, actor, { view: 'policies' })).data[0].id, policy.id);
  const proposal = {
    ...input,
    target: 'accommodation',
    studentId,
    policyId: policy.id,
    intentId: 'draft-3',
  };
  const draft = await service.draft(actor, proposal);
  await publish(draft.id, 'publish-3');
  const [partition] = await tx.$queryRaw`SELECT id,payload FROM lms_accommodation_partitions`;
  assert.deepEqual(partition.payload, { description: 'terms' });
  const check = () => assertAccommodationPartition(tx, tenantId, schoolId, partition.id);
  await check();
  const withdrawal = await service.draft(actor, {
    ...proposal,
    intentId: 'draft-4',
    state: 'revoked',
  });
  await publish(withdrawal.id, 'publish-4');
  await assert.rejects(check(), (e) => e.status === 404);
  await t.test(
    'J145: a custody hold stops the picker and the published read immediately',
    async () => {
      const guardianUserId = '10000000-0000-4000-8000-000000000006';
      const materialId = '10000000-0000-4000-8000-000000000007';
      await db.exec(`CREATE TABLE students AS SELECT '${tenantId}'::uuid tenant_id,'${schoolId}'::uuid organization_id,'${studentId}'::uuid id,null::timestamp deleted_at,'Test' first_name,'Student' last_name,'1' admission_number;
      CREATE TABLE guardians AS SELECT tenant_id,'${guardianUserId}'::uuid id,'${guardianUserId}'::uuid user_id,'Test' first_name,'Guardian' last_name FROM students;
      CREATE TABLE student_guardians AS SELECT tenant_id,id student_id,'${guardianUserId}'::uuid guardian_id FROM students;
      CREATE TABLE learner_relationships AS SELECT tenant_id,organization_id,id learner_id,'guardian' purpose,'principal' party_type,'${guardianUserId}'::uuid party_id,'active' state,false AS legacy,'review' proof_ref,null::text custody_restriction_ref,now() effective_from,null::timestamp effective_to FROM students;
      CREATE TABLE course_materials AS SELECT tenant_id,organization_id,'${materialId}'::uuid id,'published' publication_state,1 publication_version_no,'Material' title FROM students;
      CREATE TABLE lms_capability_profile AS SELECT tenant_id,organization_id,'materials' capability,true enabled,true guardian_reads_enabled,'v1' release_profile_version FROM students;
      CREATE TABLE lms_material_guardian_grants(id uuid DEFAULT gen_random_uuid(),tenant_id uuid,organization_id uuid,student_id uuid,guardian_user_id uuid,material_id uuid,projection text,purpose text,release_profile_version text,revoked_at timestamptz);`);
      const author = { ...actor, family: 'lms.guardian_access' };
      const sign = (draftId, intentId) =>
        service.publish({ ...author, userId: reviewer }, { draftId, intentId });
      const terms = await service.draft(author, { ...input, intentId: 'terms' });
      const approved = await sign(terms.id, 'terms-review');
      const grant = await service.draft(author, {
        ...input,
        target: 'guardian',
        policyId: approved.id,
        guardianUserId,
        studentId,
        materialId,
        publicationVersion: 1,
        releaseProfileVersion: 'v1',
        projection: 'summary',
        intentId: 'grant',
      });
      await sign(grant.id, 'grant-review');
      const rows = await tx.$queryRaw`SELECT * FROM lms_material_guardian_grants`;
      const read = () => latestDecisionsOnGrants(tx, tenantId, guardianUserId, rows);
      const pick = async () =>
        (await accessPage(tx, author, { view: 'guardians', studentId })).data;
      assert.equal((await read())[0].projection, 'summary');
      assert.equal((await pick())[0].id, guardianUserId);
      assert.equal((await accessPage(tx, author, { view: 'history' })).data.length, 2);
      await db.exec("UPDATE learner_relationships SET custody_restriction_ref='hold'");
      assert.deepEqual(await read(), []);
      assert.deepEqual(await pick(), []);
    }
  );
});
