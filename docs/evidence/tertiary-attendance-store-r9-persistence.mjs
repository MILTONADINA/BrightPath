// Host-only whole-chain proof for every port and extension method (real Prisma over PGlite).
// Round 9: publication recheck, policy refusal, card revocation authority and remark intent.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';

// A receipt digest key for this run only; it is never written anywhere.
process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
const h = await harness();
const { db, prisma, pool, require, compiler, scope, actor, offering, period, otherTenant, otherSchool } = h;
const source = name => fileURLToPath(new URL(`../../backend/src/tertiary-attendance/${name}`, import.meta.url));
const port = require(source('tertiary-attendance-store.port.ts'));
const evidencePort = require(source('tertiary-attendance-evidence-flow.helper.ts'));
const adapterPath = source('tertiary-attendance-prisma-store.helper.ts');
const adapter = existsSync(adapterPath) ? require(adapterPath) : null;
const store = adapter ? new adapter.PrismaTertiaryAttendanceStore(prisma) : new port.DisabledTertiaryAttendanceStore();
const evidence = adapter ? new adapter.PrismaTertiaryAttendanceEvidenceStore(prisma) : new evidencePort.DisabledTertiaryAttendanceEvidenceStore();
const policyHelper = require(source('tertiary-attendance-policy.helper.ts'));
const { PrismaTertiaryAttendancePolicies } = require(source('tertiary-attendance-prisma-policy.helper.ts'));

const foreignScopes = [{ ...scope, tenantId: otherTenant }, { ...scope, organizationId: otherSchool }];
const tables = ['course_session_batches', 'course_sessions', 'course_session_versions', 'course_session_policy_pins',
  'course_session_roster_entries', 'course_attendance', 'course_attendance_corrections', 'attendance_capture_signals',
  'attendance_qr_challenges', 'attendance_nfc_readers', 'attendance_nfc_cards', 'attendance_nfc_batches',
  'attendance_remarks', 'course_attendance_receipts', 'audit_logs'];
const snapshot = async () => {
  const out = [];
  for (const table of tables) {
    const { rows } = await db.query(`SELECT coalesce(md5(string_agg(t::text, '|' ORDER BY t::text)), '-') d FROM public.${table} t`);
    out.push(`${table}:${rows[0].d}`);
  }
  return out;
};
/** Foreign tenant and foreign school: nothing is read and nothing is written. */
async function hidden(call) {
  for (const foreign of foreignScopes) {
    const before = await snapshot();
    let value;
    let refused = false;
    try { value = await call(foreign); } catch (error) {
      assert.match(String(error.message), /Not found|Version conflict/, `unexpected refusal: ${error.message}`);
      refused = true;
    }
    if (!refused) {
      assert.ok(value === null || (Array.isArray(value) && value.length === 0) || (value && Array.isArray(value.items) && value.items.length === 0),
        `foreign scope read ${JSON.stringify(value)}`);
    }
    assert.deepEqual(await snapshot(), before, 'foreign scope wrote');
  }
}
let failed = 0;
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}: ${String(error.message).split('\n').filter(Boolean).slice(0, 2).join(' / ').slice(0, 220)}`);
  }
}
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];

try {
  const t = scope.tenantId, o = scope.organizationId;
  const { academic_year_id: year } = await one('SELECT academic_year_id FROM course_offerings WHERE id=$1', [offering]);
  const staff = (await one(`INSERT INTO staff(tenant_id,organization_id,user_id,staff_number,employee_type,designation,gender,phone,hire_date)
    VALUES($1,$2,$3,'STAFF-1','permanent','Lecturer','male','0000000000','2027-01-01') RETURNING id`, [t, o, actor])).id;
  const assignment = (await one(`INSERT INTO tertiary_lecturer_assignments(tenant_id,organization_id,staff_id,offering_id,credit_hundredths,contact_hundredths,rule_version,actor_id,started_at)
    VALUES($1,$2,$3,$4,100,100,1,$5,'2027-01-01T00:00:00Z') RETURNING id`, [t, o, staff, offering, actor])).id;
  const learners = [];
  for (const n of [1, 2]) {
    const user = `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${n}`;
    await db.query('INSERT INTO users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,$3,$4,$5)', [user, t, `learner${n}@example.test`, 'Test', 'Learner']);
    await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2) ON CONFLICT (id) DO NOTHING', [user, `learner${n}@example.test`]);
    await db.query('INSERT INTO profiles(id,tenant_id,organization_id) VALUES($1,$2,$3) ON CONFLICT (id) DO NOTHING', [user, t, o]);
    const id = (await one(`INSERT INTO students(tenant_id,organization_id,admission_number,first_name,last_name,profile_id) VALUES($1,$2,$3,'Test','Learner',$4) RETURNING id`, [t, o, `AT-${n}`, user])).id;
    const aggregate = (await one(`INSERT INTO tertiary_registration_aggregates(tenant_id,organization_id,student_id,academic_year_id,semester,intent_id,base_version,created_by)
      VALUES($1,$2,$3,$4,1,$5,0,$6) RETURNING id`, [t, o, id, year, `reg-${n}`, actor])).id;
    await db.query('INSERT INTO tertiary_course_reservations(tenant_id,organization_id,aggregate_id,offering_id,student_id) VALUES($1,$2,$3,$4,$5)', [t, o, aggregate, offering, id]);
    learners.push({ id, user });
  }
  const [first, second] = learners;
  const term = (await one(`INSERT INTO terms(tenant_id,academic_year_id,name,number,start_date,end_date) VALUES($1,$2,'Term fixture',1,'2027-01-01','2027-06-30') RETURNING id`, [t, year])).id;
  const calendar = (await one(`INSERT INTO academic_calendar_versions(tenant_id,organization_id,academic_year_id,version_no,status,created_by) VALUES($1,$2,$3,1,'draft',$4) RETURNING id`, [t, o, year, actor])).id;
  await db.query(`INSERT INTO academic_calendar_terms(tenant_id,organization_id,version_id,term_no,label,starts_on,ends_on) VALUES($1,$2,$3,1,'Fixture','2027-01-01','2027-06-30')`, [t, o, calendar]);
  await db.query('SELECT academic_calendar_publish($1::uuid,$2::uuid,$3::uuid,$4::uuid)', [t, o, calendar, actor]);
  const rules = (await one(`INSERT INTO timetable_policy_versions(tenant_id,organization_id,version_no,allocation_model,collision_rule,margin_before_min,margin_after_min,notice_minutes,custody_minutes,accommodation_version,max_slots_per_version,max_slots_per_request,intent_id,created_by)
    VALUES($1,$2,1,'personal_registration','reject',0,0,0,1,1,1,1,gen_random_uuid(),$3) RETURNING id`, [t, o, actor])).id;
  const draftVersion = (await one(`INSERT INTO timetable_versions(tenant_id,organization_id,period_id,state,name,school_timezone,policy_version_id,created_by) VALUES($1,$2,$3,'draft','Fixture','Africa/Nairobi',$4,$5) RETURNING id`, [t, o, term, rules, actor])).id;
  const timetable = (await one(`INSERT INTO timetable_versions(tenant_id,organization_id,period_id,version_no,state,name,school_timezone,policy_version_id,source_draft_id,published_at,published_by,publish_intent_id,created_by)
    VALUES($1,$2,$3,1,'published','Fixture','Africa/Nairobi',$4,$5,now(),$6,gen_random_uuid(),$6) RETURNING id`, [t, o, term, rules, draftVersion, actor])).id;
  await db.query('INSERT INTO timetable_publication_pointer(tenant_id,organization_id,period_id,version_id,pointer_version) VALUES($1,$2,$3,$4,1)', [t, o, term, timetable]);
  await db.query(`INSERT INTO course_attendance_source_pins(tenant_id,organization_id,offering_id,period_id,timetable_period_id,calendar_version_id,actor_id,reason,intent_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,'Exact institution source linkage','source-r8')`, [t, o, offering, period, term, calendar, actor]);

  class Named extends policyHelper.AttendanceNamedApprovers { isNamedApprover() { return Promise.resolve(true); } }
  const policies = new PrismaTertiaryAttendancePolicies(prisma, new Named());
  const subject = '99999999-9999-4999-8999-999999999997';
  const publication = (family, version, body) => ({ family, version, expectedPriorVersion: version === 1 ? null : version - 1,
    actorId: actor, subjectId: subject, intentId: `${family}-${version}`, reason: 'Fixture approval',
    effectiveFromIso: '2026-01-01T00:00:00.000Z', effectiveToIso: null, evidence: { provenance: 'fixture' }, body });
  const unitBody = { rules: { offering: { unit: 'offering', sessionKinds: ['lecture'], threshold: 0.5 } } };
  await db.exec('SET ROLE service_role');
  await policies.publish(scope, publication('attendance_session', 1, { published: ['completed', 'cancelled'], completed: ['corrected'] }));
  await policies.publish(scope, publication('attendance_qr', 1, { challengeTtlSeconds: 60 }));
  await policies.publish(scope, publication('attendance_remark', 1, { purposes: ['welfare'], audiences: ['lecturer'], retentionDays: { welfare: 30 } }));

  await check('publishing needs a named approver', async () => {
    const refusing = new PrismaTertiaryAttendancePolicies(prisma, new policyHelper.RefusingAttendanceApprovers());
    const input = publication('attendance_capture', 1, {});
    await assert.rejects(refusing.publish(scope, input), error => {
      const body = error.getResponse();
      assert.equal(body.code, 'TERTIARY.POLICY.MISSING');
      assert.deepEqual(body.details, { action: 'invite_and_name_approver', family: 'attendance_capture', organizationId: o });
      return true;
    });
    await assert.rejects(policies.publish(scope, { ...input, subjectId: actor }), error => {
      assert.equal(error.getResponse().details.action, 'ask_another_approver');
      return true;
    });
    assert.equal((await one("SELECT count(*)::int n FROM tertiary_policy_versions WHERE policy_kind='attendance_capture'")).n, 0);
  });
  const version = { offeringId: offering, periodId: period, startsAtIso: '2027-02-01T08:00:00.000Z', endsAtIso: '2027-02-01T09:00:00.000Z',
    timezone: 'Africa/Nairobi', calendarVersion: calendar, roomId: null, staffId: staff, timetableVersion: 1 };
  const draft = { idempotencyKey: 'idem-0001', intentId: 'draft-1', payloadDigest: 'fixture', offeringId: offering, periodId: period,
    timetableVersion: 1, createdBy: actor, sessions: [{ sessionKind: 'lecture', staffAssignmentId: assignment, version }] };
  let batch, session;

  await check('createDraftBatch', async () => {
    await hidden(f => store.createDraftBatch(f, offering, draft));
    batch = await store.createDraftBatch(scope, offering, draft);
    session = (await one('SELECT id FROM course_sessions WHERE batch_id=$1', [batch.batchId])).id;
    assert.equal(batch.offeringId, offering);
  });
  await check('findBatchByKey', async () => {
    assert.deepEqual(await store.findBatchByKey(scope, offering, 'idem-0001'), batch);
    await hidden(f => store.findBatchByKey(f, offering, 'idem-0001'));
  });
  await check('findBatch', async () => {
    assert.equal((await store.findBatch(scope, batch.batchId)).status, 'draft');
    await hidden(f => store.findBatch(f, batch.batchId));
  });
  await check('staffAssignment', async () => {
    assert.equal((await store.staffAssignment(scope, assignment)).staffId, staff);
    await hidden(f => store.staffAssignment(f, assignment));
  });
  await check('offeringFacts', async () => {
    assert.equal((await store.offeringFacts(scope, offering, period)).calendarVersion, calendar);
    await hidden(f => store.offeringFacts(f, offering, period));
  });
  await check('currentTimetableVersion', async () => {
    assert.equal(await store.currentTimetableVersion(scope, offering, period), 1);
    await hidden(f => store.currentTimetableVersion(f, offering, period));
  });
  const commit = () => ({ idempotencyKey: 'publish-0001', intentId: 'publish-1', payloadDigest: 'published', publisherId: actor,
    versions: [{ batchId: batch.batchId, version: 1, status: 'published', deliveryByRecipient: {} }], expectedLiveVersion: null });
  await check('AC5 publication without an attendance policy is refused and writes nothing', async () => {
    const before = await snapshot();
    await assert.rejects(store.commitPublication(scope, batch.batchId, commit()), error => error.getResponse().code === 'TERTIARY.POLICY.MISSING');
    assert.deepEqual(await snapshot(), before);
  });
  await policies.publish(scope, publication('attendance_unit', 1, unitBody));
  const pin = (version, calendarId) => db.query(`INSERT INTO course_attendance_source_pins(tenant_id,organization_id,offering_id,period_id,version,timetable_period_id,calendar_version_id,actor_id,reason,intent_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'Successor linkage',$9)`, [t, o, offering, period, version, term, calendarId, actor, 'source-' + version]);
  await check('AC3 a superseded source is refused inside the publication transaction', async () => {
    await db.exec('RESET ROLE');
    const unpublished = (await one("INSERT INTO academic_calendar_versions(tenant_id,organization_id,academic_year_id,version_no,status,created_by) VALUES($1,$2,$3,2,'draft',$4) RETURNING id", [t, o, year, actor])).id;
    await pin(2, unpublished);
    await db.exec('SET ROLE service_role');
    const before = await snapshot();
    await assert.rejects(store.commitPublication(scope, batch.batchId, commit()), error => error.getResponse().code === 'TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID');
    assert.deepEqual(await snapshot(), before);
    await db.exec('RESET ROLE');
    await pin(3, calendar);
    await db.exec('SET ROLE service_role');
  });
  await check('commitPublication', async () => {
    await hidden(f => store.commitPublication(f, batch.batchId, commit()));
    await assert.rejects(store.commitPublication(scope, batch.batchId, { ...commit(), expectedLiveVersion: 4 }), /Version conflict/);
    assert.deepEqual(await store.commitPublication(scope, batch.batchId, commit()), commit().versions[0]);
    assert.deepEqual(await store.commitPublication(scope, batch.batchId, commit()), commit().versions[0]);
    await assert.rejects(store.commitPublication(scope, batch.batchId, { ...commit(), publisherId: first.user }), /Version conflict/);
    const stored = await one('SELECT lifecycle_version, policy_version FROM course_sessions WHERE id=$1', [session]);
    assert.deepEqual(stored, { lifecycle_version: 2, policy_version: 1 });
    assert.equal((await one("SELECT count(*)::int n FROM audit_logs WHERE action='tertiary_attendance.batch.published'")).n, 1);
  });
  await check('findPublicationByKey', async () => {
    assert.equal((await store.findPublicationByKey(scope, batch.batchId, 'publish-0001')).payloadDigest, 'published');
    await hidden(f => store.findPublicationByKey(f, batch.batchId, 'publish-0001'));
  });
  await check('publicationVersions', async () => {
    assert.deepEqual(await store.publicationVersions(scope, offering, period), commit().versions);
    await hidden(f => store.publicationVersions(f, offering, period));
  });
  await check('sessionHistory', async () => {
    assert.deepEqual((await store.sessionHistory(scope, session)).map(v => v.state), ['draft', 'published']);
    await hidden(f => store.sessionHistory(f, session));
  });
  await check('sessionTransitionPolicy', async () => {
    assert.deepEqual(await store.sessionTransitionPolicy(scope, session), { published: ['completed', 'cancelled'], completed: ['corrected'] });
    await hidden(f => store.sessionTransitionPolicy(f, session));
  });
  // The roster snapshot has no authoring API yet; the fixture writes it as service_role.
  for (const learner of learners) {
    await db.query(`INSERT INTO course_session_roster_entries(tenant_id,organization_id,session_id,roster_version,learner_id,unit_key,registered_kinds,added_by)
      VALUES($1,$2,$3,1,$4,'offering',ARRAY['lecture'],$5)`, [t, o, session, learner.id, actor]).catch(error => console.log(`fixture roster: ${error.message}`));
  }
  await check('listPublishedSessions', async () => {
    const page = await store.listPublishedSessions(scope, actor, { limit: 25 });
    assert.deepEqual(page.items.map(i => i.sessionId), [session]);
    assert.equal(page.items[0].state, 'published');
    assert.equal(page.items[0].publicationVersion, 1);
    assert.equal(page.nextCursor, null);
    assert.equal((await store.listPublishedSessions(scope, first.user, { limit: 25 })).items.length, 1);
    assert.equal((await store.listPublishedSessions(scope, subject, { limit: 25 })).items.length, 0);
    assert.equal((await store.listPublishedSessions(scope, actor, { limit: 25, after: session })).items.length, 0);
    await hidden(f => store.listPublishedSessions(f, actor, { limit: 25 }));
  });
  await check('sessionRoster', async () => {
    const roster = await store.sessionRoster(scope, session, actor, { limit: 1 });
    assert.equal(roster.rosterVersion, 1);
    assert.equal(roster.policy.version, 1);
    assert.equal(roster.registrations.length, 1);
    assert.deepEqual(roster.scheduled, [{ id: session, kind: 'lecture' }]);
    const rest = await store.sessionRoster(scope, session, actor, { limit: 1, after: roster.nextCursor });
    assert.equal(rest.registrations.length, 1);
    assert.equal(rest.nextCursor, null);
    assert.equal(await store.sessionRoster(scope, session, first.user, { limit: 5 }), null);
    await hidden(f => store.sessionRoster(f, session, actor, { limit: 5 }));
  });
  const captureTime = { capturedAtUtc: '2027-02-01T08:00:00.000Z', receivedAtUtc: '2027-02-01T08:00:01.000Z', localDate: '2027-02-01',
    localTime: '11:00:00', timezone: 'Africa/Nairobi', calendarVersion: calendar,
    captureProvenance: { source: 'manual', authoritative: false }, receiptProvenance: { authoritative: true } };
  await check('commitRecordAggregate', async () => {
    const before = await store.recordAggregate(scope, session);
    const next = { ...before, baseVersion: 1, decisions: { [first.id]: 'present' }, committedIntentIds: ['record-1'] };
    const provenance = { actorId: actor, captureTime };
    await hidden(f => store.commitRecordAggregate(f, session, next, 'record-1', provenance));
    assert.deepEqual(await store.commitRecordAggregate(scope, session, next, 'record-1', provenance), next);
    assert.deepEqual(await store.commitRecordAggregate(scope, session, next, 'record-1', provenance), next);
    await assert.rejects(store.commitRecordAggregate(scope, session, { ...next, baseVersion: 2, decisions: { [first.id]: 'absent' } }, 'record-x', provenance), /Version conflict/);
  });
  await check('recordAggregate', async () => {
    assert.deepEqual((await store.recordAggregate(scope, session)).decisions, { [first.id]: 'present' });
    await hidden(f => store.recordAggregate(f, session));
  });
  const signal = { intentId: 'signal-1', idempotencyKey: 'signal-0001', submittedBy: actor, method: 'manual', learnerId: second.id,
    outcome: 'accepted_as_evidence', riskFlags: [], claimedCapturedAtIso: '2027-02-01T08:00:00.000Z', sourceId: null };
  await check('appendSignal', async () => {
    await hidden(f => store.appendSignal(f, session, signal));
    const saved = await store.appendSignal(scope, session, signal);
    assert.deepEqual(await store.appendSignal(scope, session, signal), saved);
    const row = await one('SELECT learner_id, signal_data FROM attendance_capture_signals WHERE id=$1', [saved.signalId]);
    assert.equal(row.learner_id, second.id);
    assert.equal(row.signal_data.submittedBy, actor);
    assert.equal((await one('SELECT count(*)::int n FROM course_attendance')).n, 1);
  });
  await check('captureSessionFacts', async () => {
    assert.deepEqual(await store.captureSessionFacts(scope, session, actor, second.id),
      { sessionId: session, timezone: 'Africa/Nairobi', calendarVersion: calendar, learnerOnRoster: true, actorMayCapture: true });
    assert.equal((await store.captureSessionFacts(scope, session, first.user, second.id)).actorMayCapture, false);
    await hidden(f => store.captureSessionFacts(f, session, actor, second.id));
  });
  let record;
  const write = () => ({ expectedBaseVersion: 1, nextBaseVersion: 2, learnerId: second.id, state: 'absent', rosterVersion: 1, policyVersion: 1,
    intentId: 'record-2', idempotencyKey: 'record-0002', decidedBy: actor, captureTime,
    audit: { action: 'tertiary_attendance.record.committed', actorId: actor, resourceType: 'course_attendance' } });
  await check('commitCaptureRecord', async () => {
    await hidden(f => store.commitCaptureRecord(f, session, write()));
    const out = await store.commitCaptureRecord(scope, session, write());
    assert.equal(out.status, 'committed');
    record = out.row.recordId;
    assert.equal(out.row.state, 'absent');
    assert.equal((await store.commitCaptureRecord(scope, session, write())).row.recordId, record);
    assert.equal((await store.commitCaptureRecord(scope, session, { ...write(), intentId: 'record-3', idempotencyKey: 'record-0003' })).status, 'version_conflict');
    assert.equal((await store.commitCaptureRecord(scope, session, { ...write(), state: 'late' })).status, 'intent_conflict');
  });
  await check('captureRecord', async () => {
    const row = await store.captureRecord(scope, record, actor);
    assert.equal(row.actorMayCorrect, true);
    assert.equal(row.version, 1);
    assert.equal((await store.captureRecord(scope, record, first.user)).actorMayCorrect, false);
    await hidden(f => store.captureRecord(f, record, actor));
  });
  await check('appendCaptureCorrection', async () => {
    const correction = { expectedVersion: 1, state: 'present', reason: 'Verified arrival', intentId: 'correct-1', idempotencyKey: 'correct-0001',
      correctedBy: actor, captureTime, audit: { action: 'tertiary_attendance.record.corrected', actorId: actor, resourceType: 'course_attendance' } };
    await hidden(f => store.appendCaptureCorrection(f, record, correction));
    const out = await store.appendCaptureCorrection(scope, record, correction);
    assert.deepEqual([out.row.version, out.row.state, out.row.supersedesVersion, out.row.correctionReason], [2, 'present', 1, 'Verified arrival']);
    assert.equal((await store.appendCaptureCorrection(scope, record, correction)).row.version, 2);
    assert.equal((await store.appendCaptureCorrection(scope, record, { ...correction, intentId: 'correct-2', idempotencyKey: 'correct-0002' })).status, 'version_conflict');
    assert.equal((await one('SELECT state FROM course_attendance WHERE id=$1', [record])).state, 'absent');
  });
  await check('remarkApproval', async () => {
    assert.deepEqual(await store.remarkApproval(scope, record), { purposes: ['welfare'], audiences: ['lecturer'], retentionDays: { welfare: 30 } });
    await hidden(f => store.remarkApproval(f, record));
  });
  const remark = { purpose: 'welfare', audience: 'lecturer', authorId: actor, text: 'Arrived by clinic referral', priorVersion: null, intentId: 'remark-1', correctionReason: null };
  await check('writeRemark', async () => {
    await hidden(f => store.writeRemark(f, record, remark));
    await assert.rejects(store.writeRemark(scope, record, { ...remark, audience: 'guardian' }), /not approved/i);
    assert.deepEqual(await store.writeRemark(scope, record, remark), { version: 1 });
    assert.deepEqual(await store.writeRemark(scope, record, remark), { version: 1 });
    await assert.rejects(store.writeRemark(scope, record, { ...remark, text: 'Changed' }), /already bound/);
    await assert.rejects(store.writeRemark(scope, record, { ...remark, intentId: 'remark-2', priorVersion: 1 }), /Version conflict/);
    const fix = { ...remark, intentId: 'remark-2', priorVersion: 1, text: 'Arrived late, referral seen', correctionReason: 'Wording' };
    assert.deepEqual(await store.writeRemark(scope, record, fix), { version: 2 });
    assert.deepEqual(await store.writeRemark(scope, record, fix), { version: 2 });
    assert.deepEqual(await store.writeRemark(scope, record, remark), { version: 1 });
    const { rows } = await db.query('SELECT version, intent_id, correction_reason FROM attendance_remarks WHERE record_id=$1 ORDER BY version', [record]);
    assert.deepEqual(rows, [{ version: 1, intent_id: 'remark-1', correction_reason: null }, { version: 2, intent_id: 'remark-2', correction_reason: 'Wording' }]);
    assert.deepEqual((await store.captureRecord(scope, record, actor)).remarkIntentIds, ['remark-2', 'remark-1']);
    for (const [intent, reason, constraint] of [[null, 'x', /intent_required/], ['remark-3', null, /reason_required/], ['remark-1', 'x', /intent_key/]]) {
      await assert.rejects(db.query(`INSERT INTO attendance_remarks(tenant_id,organization_id,record_id,version,purpose,audience,retention_days,author_id,text,intent_id,correction_reason)
        VALUES($1,$2,$3,3,'welfare','lecturer',30,$4,'x',$5,$6)`, [t, o, record, actor, intent, reason]), constraint);
    }
    assert.equal((await store.captureRecord(scope, record, actor)).remark.retentionDays, 30);
  });
  await check('qrIssueContext', async () => {
    assert.deepEqual(await evidence.qrIssueContext(scope, session, actor),
      { offeringId: offering, issuerAssigned: true, sessionActive: true, challengeTtlSeconds: 60 });
    assert.equal((await evidence.qrIssueContext(scope, session, first.user)).issuerAssigned, false);
    await hidden(f => evidence.qrIssueContext(f, session, actor));
  });
  const challenge = { challengeId: '77777777-7777-4777-8777-777777777777', tenantId: t, schoolId: o, sessionId: null, offeringId: offering,
    issuerId: actor, issuerAuthorised: true, expiresAtIso: '2027-02-01T08:01:00.000Z' };
  await check('issueQrChallenge', async () => {
    challenge.sessionId = session;
    await hidden(f => store.issueQrChallenge(f, session, { ...challenge, tenantId: f.tenantId, schoolId: f.organizationId }));
    assert.deepEqual(await store.issueQrChallenge(scope, session, challenge), challenge);
  });
  await check('qrChallenge', async () => {
    assert.deepEqual(await store.qrChallenge(scope, challenge.challengeId), challenge);
    await hidden(f => store.qrChallenge(f, challenge.challengeId));
  });
  const response = { intentId: 'qr-1', idempotencyKey: 'qr-response-1', learnerId: first.user, challengeId: challenge.challengeId,
    responseNonce: 'nonce-1', outcome: 'accepted_as_evidence', reason: null, riskFlags: ['risk'], correctionPreserved: false,
    claimedCapturedAtIso: '2027-02-01T08:00:00.000Z' };
  await check('appendQrResponse', async () => {
    await hidden(f => evidence.appendQrResponse(f, session, response));
    const saved = await evidence.appendQrResponse(scope, session, response);
    assert.deepEqual(await evidence.appendQrResponse(scope, session, response), saved);
    await assert.rejects(evidence.appendQrResponse(scope, session, { ...response, intentId: 'qr-2', idempotencyKey: 'qr-response-2' }), /Version conflict/);
  });
  await check('qrLearnerContext', async () => {
    const context = await store.qrLearnerContext(scope, challenge.challengeId);
    assert.deepEqual([...context.enrolledLearnerIds].sort(), [first.user, second.user].sort());
    assert.deepEqual(context.usedNonces, ['nonce-1']);
    assert.deepEqual(context.answeredLearnerIds, [first.user]);
    assert.deepEqual(context.correctedLearnerIds, [second.user]);
    assert.equal(context.riskFlag, true);
    await hidden(f => store.qrLearnerContext(f, challenge.challengeId));
  });
  const reader = '55555555-5555-4555-8555-555555555555';
  const card = '66666666-6666-4666-8666-666666666666';
  await db.query('INSERT INTO attendance_nfc_readers(id,tenant_id,organization_id,registered,attested,last_sequence) VALUES($1,$2,$3,true,true,0)', [reader, t, o]);
  await db.query("INSERT INTO attendance_nfc_cards(id,tenant_id,organization_id,card_uid,principal_id) VALUES($1,$2,$3,'card-1',$4)", [card, t, o, first.user]);
  await check('nfcReader', async () => {
    assert.equal((await store.nfcReader(scope, reader)).attested, true);
    await hidden(f => store.nfcReader(f, reader));
  });
  await check('nfcCard', async () => {
    assert.equal((await evidence.nfcCard(scope, card)).principalId, first.user);
    await hidden(f => evidence.nfcCard(f, card));
  });
  const nfc = sequence => ({ readerId: reader, tenantId: t, schoolId: o, sessionId: session, tamperEvident: false,
    signals: [{ sequence, cardUid: 'card-1', claimedPrincipalId: first.user, sessionId: session, challengeId: `tap-${sequence}` }] });
  const provenance = n => ({ intentId: `nfc-${n}`, idempotencyKey: `nfc-batch-${n}`, submittedBy: actor });
  await check('appendNfcBatch', async () => {
    await hidden(f => store.appendNfcBatch(f, reader, nfc(1), provenance(1)));
    const saved = await store.appendNfcBatch(scope, reader, nfc(1), provenance(1));
    assert.deepEqual(await store.appendNfcBatch(scope, reader, nfc(1), provenance(1)), saved);
    assert.equal((await store.nfcReader(scope, reader)).lastSequence, 1);
  });
  await check('nfcContext', async () => {
    const context = await store.nfcContext(scope, session);
    assert.equal(context.cards['card-1'].principalId, first.user);
    assert.deepEqual([...context.enrolledPrincipalIds].sort(), [first.user, second.user].sort());
    assert.deepEqual(context.usedChallengeIds, ['tap-1']);
    await hidden(f => store.nfcContext(f, session));
  });
  await check('appendNfcReconciliation', async () => {
    const write = { ...provenance(2), batch: nfc(2), verdict: { code: null, signals: [] } };
    await hidden(f => evidence.appendNfcReconciliation(f, reader, write));
    const saved = await evidence.appendNfcReconciliation(scope, reader, write);
    const row = await one('SELECT batch_data FROM attendance_nfc_batches WHERE id=$1', [saved.batchId]);
    assert.equal(row.batch_data.verdict.signals[0].outcome, 'review');
  });
  await check('revokeNfcCard', async () => {
    const revocation = { intentId: 'revoke-1', idempotencyKey: 'revoke-0001', reason: 'shared', revokedBy: actor, sessionId: null,
      card: { cardUid: 'card-1', principalId: first.user, revoked: true, shared: true } };
    const denied = error => error.getResponse().code === 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED';
    const before = await snapshot();
    await assert.rejects(evidence.revokeNfcCard(scope, card, revocation), denied);
    await assert.rejects(evidence.revokeNfcCard(scope, card, { ...revocation, sessionId: session, revokedBy: second.user }), denied);
    assert.deepEqual(await snapshot(), before);
    revocation.sessionId = session;
    await hidden(f => evidence.revokeNfcCard(f, card, revocation));
    assert.deepEqual(await evidence.revokeNfcCard(scope, card, revocation), revocation.card);
    assert.deepEqual(await evidence.revokeNfcCard(scope, card, revocation), revocation.card);
    assert.equal((await one("SELECT count(*)::int n FROM audit_logs WHERE action='tertiary_attendance.nfc.card_revoked'")).n, 1);
  });
  await check('appendSessionVersion', async () => {
    const next = { sessionId: session, version: 3, state: 'completed', supersedesVersion: 2, changedBy: actor, reason: 'Held', changedAtIso: '2027-02-01T10:00:00.000Z' };
    await hidden(f => store.appendSessionVersion(f, session, next, 2));
    assert.deepEqual(await store.appendSessionVersion(scope, session, next, 2), next);
  });
  await check('in-flight session keeps its policy version', async () => {
    await policies.publish(scope, publication('attendance_unit', 2, { rules: { offering: { unit: 'offering', sessionKinds: [], threshold: 0.9 } } }));
    await policies.publish(scope, publication('attendance_session', 2, { published: ['cancelled'] }));
    assert.equal((await store.sessionRoster(scope, session, actor, { limit: 5 })).policy.version, 1);
    assert.equal((await store.recordAggregate(scope, session)).policyVersion, 1);
    assert.deepEqual(await store.sessionTransitionPolicy(scope, session), { published: ['completed', 'cancelled'], completed: ['corrected'] });
  });
  await check('AC7 no receipt keeps remark text or a correction reason', async () => {
    const { rows } = await db.query("SELECT coalesce(string_agg(r::text, ' '), '') kept, count(*) FILTER (WHERE operation IN ('remark.write','record.correct'))::int n FROM course_attendance_receipts r");
    assert.equal(rows[0].n, 3);
    for (const secret of ['Arrived by clinic referral', 'Arrived late, referral seen', 'Wording', 'Verified arrival'])
      assert.ok(!rows[0].kept.includes(secret), `receipt keeps: ${secret}`);
  });
  await check('committed facts are append-only', async () => {
    await db.exec('RESET ROLE');
    for (const table of ['course_attendance', 'course_attendance_corrections', 'course_session_versions', 'attendance_capture_signals',
      'attendance_nfc_batches', 'attendance_remarks', 'course_attendance_receipts', 'course_session_roster_entries']) {
      await assert.rejects(db.query(`UPDATE public.${table} SET created_at=created_at`), /append.only/i, `${table} update`);
      await assert.rejects(db.query(`DELETE FROM public.${table}`), /append.only|foreign key/i, `${table} delete`);
    }
    await db.exec('SET ROLE service_role');
  });
  console.log(failed ? `FAIL r9 persistence: ${failed} failing checks` : 'PASS r9 persistence: all checks');
} finally { await prisma.$disconnect(); await pool.end(); await db.close(); }
// Set after PGlite has closed: its shutdown resets process.exitCode.
process.exitCode = failed ? 1 : 0;
