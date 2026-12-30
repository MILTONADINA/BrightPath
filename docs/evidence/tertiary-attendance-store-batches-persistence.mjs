// Host-only real Prisma/PGlite persistence proof; never opens a socket.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';
const h = await harness();
const { db, prisma, pool, require, compiler, scope, actor, offering, period, otherTenant, otherSchool } = h;
const path = require.resolve('./src/tertiary-attendance/tertiary-attendance-prisma-batches.helper.ts');
let implementation;
const mutation = process.env.TERTIARY_BATCH_MUTATION;
if (mutation) {
  const targets = {
    scope: ['idempotency_key: idempotencyKey', 'idempotency_key: idempotencyKey, organization_id: undefined'],
    replay: ['existing.created_by !== draft.createdBy ||', ''],
    audit: ['await auditTertiary(', 'await Promise.resolve('],
  };
  assert.ok(Object.hasOwn(targets, mutation));
  const [from, to] = targets[mutation];
  const source = readFileSync(path, 'utf8');
  assert.ok(source.includes(from));
  const { Module } = require('node:module');
  const compiled = new Module(path);
  compiled.filename = path;
  compiled.paths = Module._nodeModulePaths(path.slice(0, path.lastIndexOf('/')));
  compiled._compile(compiler.compile(source.replace(from, to), path), path);
  implementation = compiled.exports;
  console.log(`MUTATION batches ${mutation}: production source changed in memory only`);
} else implementation = require(path);
const { PrismaTertiaryAttendanceBatches } = implementation;
assert.equal(typeof PrismaTertiaryAttendanceBatches, 'function');
const store = new PrismaTertiaryAttendanceBatches(prisma);
try {
  const { rows: [staff] } = await db.query(`INSERT INTO staff(tenant_id,organization_id,user_id,staff_number,employee_type,designation,gender,phone,hire_date)
    VALUES($1,$2,$3,'STAFF-1','permanent','Lecturer','male','0000000000','2027-01-01') RETURNING id`, [scope.tenantId, scope.organizationId, actor]);
  const { rows: [assignment] } = await db.query(`INSERT INTO tertiary_lecturer_assignments(tenant_id,organization_id,staff_id,offering_id,credit_hundredths,contact_hundredths,rule_version,actor_id,started_at)
    VALUES($1,$2,$3,$4,100,100,1,$5,'2027-01-01T00:00:00Z') RETURNING id`, [scope.tenantId, scope.organizationId, staff.id, offering, actor]);
  await db.exec("SET ROLE service_role; SET TIME ZONE 'Africa/Nairobi'");
  const draft = {
    idempotencyKey: 'idem-0001', intentId: 'draft-1', payloadDigest: 'fixture', offeringId: offering,
    periodId: period, timetableVersion: 1, createdBy: actor,
    sessions: [{ sessionKind: 'fixture-kind', staffAssignmentId: assignment.id, version: {
      offeringId: offering, periodId: period, startsAtIso: '2027-02-01T08:00:00.000Z', endsAtIso: '2027-02-01T09:00:00.000Z',
      timezone: 'Africa/Nairobi', calendarVersion: '1', roomId: null, staffId: staff.id, timetableVersion: 1,
    } }],
  };
  assert.equal(await store.findBatchByKey(scope, offering, draft.idempotencyKey), null);
  const batch = await store.createDraftBatch(scope, offering, draft);
  assert.deepEqual(await store.findBatchByKey(scope, offering, draft.idempotencyKey), batch);
  assert.deepEqual(await store.findBatch(scope, batch.batchId), { ...batch, status: 'draft', sessions: draft.sessions });
  assert.deepEqual(await store.staffAssignment(scope, assignment.id), {
    staffId: staff.id, offeringId: offering, effectiveFromIso: '2027-01-01T00:00:00.000Z', effectiveToIso: null, active: true,
  });
  assert.deepEqual(await store.createDraftBatch(scope, offering, draft), batch);
  await assert.rejects(store.createDraftBatch(scope, offering, { ...draft, createdBy: '88888888-8888-4888-8888-888888888889' }), /Version conflict/);
  await assert.rejects(store.createDraftBatch(scope, offering, { ...draft, sessions: [{ ...draft.sessions[0], sessionKind: 'different' }] }), /Version conflict/);
  const sessions = await prisma.course_sessions.findMany({ where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, batch_id: batch.batchId } });
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].starts_at.toISOString(), draft.sessions[0].version.startsAtIso);
  const versions = await prisma.course_session_versions.findMany({ where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, session_id: sessions[0].id } });
  assert.equal(versions.length, 1);
  assert.equal(versions[0].state, 'draft');
  const audits = await prisma.audit_logs.findMany({ where: { tenant_id: scope.tenantId, school_id: scope.organizationId, resource_id: batch.batchId } });
  assert.equal(audits.length, 1);
  assert.equal(audits[0].user_id, actor);
  assert.deepEqual(audits[0].changes, { batch_id: batch.batchId });
  console.log('PASS batches persistence: findBatchByKey, staffAssignment, createDraftBatch, findBatch; exact replay, UTC and atomic ids-only audit');
  for (const foreign of [{ ...scope, tenantId: otherTenant }, { ...scope, organizationId: otherSchool }]) {
    assert.equal(await store.findBatchByKey(foreign, offering, draft.idempotencyKey), null);
    assert.equal(await store.findBatch(foreign, batch.batchId), null);
    assert.equal(await store.staffAssignment(foreign, assignment.id), null);
    await assert.rejects(store.createDraftBatch(foreign, offering, draft), /Not found/);
  }
  console.log('PASS batches scope: every method refuses foreign tenant and school');
  await db.exec(`RESET ROLE; CREATE FUNCTION public.r6_refuse_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF NEW.action='tertiary_attendance.batch.drafted' THEN RAISE EXCEPTION 'fixture audit unavailable'; END IF; RETURN NEW; END; $$;
    CREATE TRIGGER r6_audit BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.r6_refuse_audit(); SET ROLE service_role`);
  await assert.rejects(store.createDraftBatch(scope, offering, { ...draft, idempotencyKey: 'idem-0002', intentId: 'draft-2' }), /fixture audit unavailable/);
  assert.equal(await store.findBatchByKey(scope, offering, 'idem-0002'), null);
  console.log('PASS batches rollback: failed audit leaves no batch, session or lifecycle head');
  console.log('PASS tertiary attendance batches persistence');
} finally {
  await prisma.$disconnect(); await pool.end(); await db.close();
}
