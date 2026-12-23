// Real Prisma queries over the whole in-process migration chain; no hosted provider.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import { fileURLToPath } from 'node:url';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';
const h = await harness();
try {
  const file = fileURLToPath(new URL('../../backend/src/tertiary-attendance/tertiary-attendance-prisma-policy.helper.ts', import.meta.url));
  let source = readFileSync(file, 'utf8');
  if (process.env.TERTIARY_POLICY_MUTATION === 'approver') {
    source = source.replace('!(await this.approvers.isNamedApprover(', '(await this.approvers.isNamedApprover(');
  }
  if (process.env.TERTIARY_POLICY_MUTATION === 'scope') {
    source = source.replaceAll('...scopeWhere(scope),', 'tenant_id: scope.tenantId,');
  }
  const loaded = new Module(file); loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(fileURLToPath(new URL('../../backend/src/tertiary-attendance/', import.meta.url)));
  loaded._compile(h.compiler.compile(source, file), file);
  const { PrismaTertiaryAttendancePolicies, RefusingAttendanceApprovers } = loaded.exports;
  const refusing = new PrismaTertiaryAttendancePolicies(h.prisma, new RefusingAttendanceApprovers());
  const allowed = new PrismaTertiaryAttendancePolicies(h.prisma, { isNamedApprover: async (school, family, person) => school === h.scope.organizationId && family === 'attendance_session' && person === h.actor });
  const request = {
    family: 'attendance_session', version: 1, expectedPriorVersion: null,
    actorId: h.actor, subjectId: '88888888-8888-4888-8888-888888888889',
    intentId: 'policy-r7-1', reason: 'Institution supplied transition policy',
    effectiveFromIso: '2027-01-01T00:00:00.000Z', effectiveToIso: null,
    evidence: { provenance: 'school-review-1', review: 'approved' },
    body: { draft: ['published'], published: ['completed'], completed: ['corrected'] },
  };
  await assert.rejects(refusing.publish(h.scope, request), /name an approver/i);
  await assert.rejects(allowed.publish(h.scope, { ...request, subjectId: h.actor }), /self/i);
  for (const scope of [{ ...h.scope, tenantId: h.otherTenant }, { ...h.scope, organizationId: h.otherSchool }]) {
    await assert.rejects(allowed.publish(scope, request));
  }
  const first = await allowed.publish(h.scope, request);
  assert.equal(first.version_no, 1);
  assert.deepEqual(await allowed.publish(h.scope, request), first);
  await assert.rejects(allowed.publish(h.scope, { ...request, reason: 'Changed payload' }));
  await assert.rejects(allowed.publish(h.scope, { ...request, effectiveFromIso: '2027-01-02T00:00:00.000Z' }));
  const second = await allowed.publish(h.scope, { ...request, version: 2, expectedPriorVersion: 1, intentId: 'policy-r7-2', body: { draft: ['cancelled'] } });
  assert.equal(second.version_no, 2);
  const old = await h.prisma.tertiary_policy_versions.findFirst({ where: { tenant_id: h.scope.tenantId, organization_id: h.scope.organizationId, id: first.id } });
  assert.equal(old.status, 'superseded');
  if (process.env.TERTIARY_POLICY_MUTATION === 'seal') await h.db.exec('ALTER TABLE tertiary_policy_versions DISABLE TRIGGER attendance_policy_immutable');
  await assert.rejects(h.db.query('UPDATE tertiary_policy_versions SET body = $1 WHERE id = $2', ['{}', first.id]), /immutable/);
  await assert.rejects(h.db.query('DELETE FROM tertiary_policy_versions WHERE id = $1', [first.id]), /immutable/);
  await assert.rejects(h.db.query('UPDATE attendance_policy_publications SET reason = $1 WHERE policy_id = $2', ['Changed', first.id]), /append.only/);
  await h.db.query(`INSERT INTO course_session_batches(id,tenant_id,organization_id,offering_id,period_id,timetable_version,idempotency_key,intent_id,payload_digest,created_by,sessions)
    VALUES($1,$2,$3,$4,$5,1,'idem-0001','draft-r7','fixture',$6,'[]')`, [h.batch,h.scope.tenantId,h.scope.organizationId,h.offering,h.period,h.actor]);
  await h.db.query(`INSERT INTO course_sessions(id,tenant_id,organization_id,batch_id,offering_id,period_id,session_kind,starts_at,ends_at,timezone,calendar_version,session_data,policy_version)
    VALUES($1,$2,$3,$4,$5,$6,'kind-1','2027-02-01T08:00:00Z','2027-02-01T09:00:00Z','Africa/Nairobi','calendar-1','{}',1)`, [h.sessionId,h.scope.tenantId,h.scope.organizationId,h.batch,h.offering,h.period]);
  assert.equal(await allowed.sessionTransitionPolicy(h.scope,h.sessionId), null);
  await h.db.query(`INSERT INTO course_session_policy_pins(tenant_id,organization_id,session_id,family,policy_id,policy_version)
    VALUES($1,$2,$3,'attendance_session',$4,1)`, [h.scope.tenantId,h.scope.organizationId,h.sessionId,first.id]);
  assert.deepEqual(await allowed.sessionTransitionPolicy(h.scope,h.sessionId),request.body);
  for (const scope of [{ ...h.scope, tenantId: h.otherTenant }, { ...h.scope, organizationId: h.otherSchool }]) {
    assert.equal(await allowed.sessionTransitionPolicy(scope,h.sessionId), null);
  }
  await assert.rejects(h.db.query(`INSERT INTO course_session_policy_pins(tenant_id,organization_id,session_id,family,policy_id,policy_version) VALUES($1,$2,$3,'attendance_session',$4,2)`, [h.scope.tenantId,h.otherSchool,h.sessionId,second.id]), /foreign key/);
  await assert.rejects(h.db.query('UPDATE course_session_policy_pins SET policy_id=$1 WHERE session_id=$2', [second.id,h.sessionId]), /append.only/);
  const before = await h.prisma.tertiary_policy_versions.count({ where: { tenant_id:h.scope.tenantId,organization_id:h.scope.organizationId } });
  await h.db.exec(`CREATE FUNCTION attendance_r7_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END; $$;
    CREATE TRIGGER attendance_r7_fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION attendance_r7_fail_audit();`);
  await assert.rejects(allowed.publish(h.scope,{ ...request, version:3, expectedPriorVersion:2, intentId:'policy-r7-3' }), /audit unavailable/);
  assert.equal(await h.prisma.tertiary_policy_versions.count({ where: { tenant_id:h.scope.tenantId,organization_id:h.scope.organizationId } }),before);
  await h.db.exec('DROP TRIGGER attendance_r7_fail_audit ON audit_logs');
  const audit = await h.db.query("SELECT count(*)::int n FROM audit_logs WHERE action='tertiary_attendance.policy.published'");
  assert.equal(audit.rows[0].n,2);
  for (const table of ['attendance_policy_publications','course_session_policy_pins']) {
    const owner = await h.db.query(`SELECT count(*)::int n FROM ${table}`);
    assert.ok(owner.rows[0].n > 0);
    await h.db.exec(`GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.${table} TO authenticated`);
    await h.db.transaction(async tx => {
      await tx.exec('SET LOCAL ROLE authenticated');
      assert.equal((await tx.query(`SELECT count(*)::int n FROM public.${table}`)).rows[0].n,0);
    });
    await assert.rejects(h.db.exec(`TRUNCATE ${table}`), /append.only|foreign key/);
  }
  console.log('PASS attendance policy RLS: authenticated sees zero publication and pin rows even with explicit SELECT grants');
  console.log('PASS attendance policies: named approver and self-approval refusal, exact replay, CAS, immutable history and atomic audit rollback');
  console.log('PASS sessionTransitionPolicy: exact superseded policy pin retained; foreign tenant and school refused; missing pin returns null');
  console.log('PASS tertiary attendance policy persistence');
} finally { await h.prisma.$disconnect(); await h.pool.end(); await h.db.close(); }
