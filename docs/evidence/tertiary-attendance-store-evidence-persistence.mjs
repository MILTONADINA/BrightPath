import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';
const h = await harness();
const { db, prisma, pool, require, compiler, scope, actor, offering, period, batch, sessionId, otherTenant, otherSchool } = h;
const path = require.resolve('./src/tertiary-attendance/tertiary-attendance-prisma-evidence.helper.ts');
let implementation;
const mutation = process.env.TERTIARY_EVIDENCE_MUTATION;
if (mutation) {
  const targets = { scope: ['id: challengeId', 'id: challengeId, organization_id: undefined'],
    audit: ['await auditTertiary(', 'await Promise.resolve('], replay: ['...next, expiresAtIso: stored.expiresAtIso', '...next'] };
  assert.ok(Object.hasOwn(targets, mutation));
  const [from, to] = targets[mutation];
  const source = readFileSync(path, 'utf8');
  assert.ok(source.includes(from));
  const { Module } = require('node:module');
  const compiled = new Module(path); compiled.filename = path;
  compiled.paths = Module._nodeModulePaths(path.slice(0, path.lastIndexOf('/')));
  compiled._compile(compiler.compile(source.replace(from, to), path), path);
  implementation = compiled.exports;
  console.log(`MUTATION evidence ${mutation}: production source changed in memory only`);
} else implementation = require(path);
const { PrismaTertiaryAttendanceEvidence } = implementation;
assert.equal(typeof PrismaTertiaryAttendanceEvidence, 'function');
const store = new PrismaTertiaryAttendanceEvidence(prisma);
const readsPath = require.resolve('./src/tertiary-attendance/tertiary-attendance-prisma-reads.helper.ts');
let readsImplementation;
if (process.env.TERTIARY_READ_MUTATION === 'scope') {
  const { Module } = require('node:module');
  const source = readFileSync(readsPath, 'utf8');
  assert.ok(source.includes('id: sessionId'));
  const compiled = new Module(readsPath); compiled.filename = readsPath;
  compiled.paths = Module._nodeModulePaths(readsPath.slice(0, readsPath.lastIndexOf('/')));
  compiled._compile(compiler.compile(source.replace('id: sessionId', 'id: sessionId, organization_id: undefined'), readsPath), readsPath);
  readsImplementation = compiled.exports;
  console.log('MUTATION reads scope: production source changed in memory only');
} else readsImplementation = require(readsPath);
const reads = new readsImplementation.PrismaTertiaryAttendanceReads(prisma);
try {
  await db.exec('SET ROLE service_role');
  await db.query(`INSERT INTO course_session_batches(id,tenant_id,organization_id,offering_id,period_id,timetable_version,idempotency_key,intent_id,payload_digest,created_by,sessions)
    VALUES($1,$2,$3,$4,$5,1,'idem-0001','draft-1','fixture',$6,'[]')`, [batch, scope.tenantId, scope.organizationId, offering, period, actor]);
  await db.query(`INSERT INTO course_sessions(id,tenant_id,organization_id,batch_id,offering_id,period_id,session_kind,starts_at,ends_at,timezone,calendar_version,session_data)
    VALUES($1,$2,$3,$4,$5,$6,'fixture-kind','2027-02-01T08:00:00Z','2027-02-01T09:00:00Z','Africa/Nairobi','1','{}')`, [sessionId, scope.tenantId, scope.organizationId, batch, offering, period]);
  const reader = '55555555-5555-4555-8555-555555555555';
  const card = '66666666-6666-4666-8666-666666666666';
  const challenge = { challengeId: '77777777-7777-4777-8777-777777777777', tenantId: scope.tenantId,
    schoolId: scope.organizationId, sessionId, offeringId: offering, issuerId: actor, issuerAuthorised: true, expiresAtIso: '2027-02-01T08:01:00.000Z' };
  await db.query('INSERT INTO attendance_nfc_readers(id,tenant_id,organization_id,registered,attested,last_sequence) VALUES($1,$2,$3,true,true,7)', [reader, scope.tenantId, scope.organizationId]);
  await db.query("INSERT INTO attendance_nfc_cards(id,tenant_id,organization_id,card_uid,principal_id) VALUES($1,$2,$3,'card-1',$4)", [card, scope.tenantId, scope.organizationId, actor]);
  assert.equal(await store.qrChallenge(scope, challenge.challengeId), null);
  await db.exec("SET TIME ZONE 'Africa/Nairobi'");
  assert.deepEqual(await store.issueQrChallenge(scope, sessionId, challenge), challenge);
  assert.deepEqual(await store.issueQrChallenge(scope, sessionId, challenge), challenge);
  assert.deepEqual(await store.qrChallenge(scope, challenge.challengeId), challenge);
  assert.deepEqual(await store.issueQrChallenge(scope, sessionId, { ...challenge, expiresAtIso: '2027-02-01T08:02:00.000Z' }), challenge);
  await assert.rejects(store.issueQrChallenge(scope, sessionId, { ...challenge, issuerId: '88888888-8888-4888-8888-888888888889' }), /Version conflict/);
  assert.deepEqual(await store.nfcReader(scope, reader), { readerId: reader, tenantId: scope.tenantId, schoolId: scope.organizationId,
    registered: true, attested: true, revoked: false, lastSequence: 7 });
  assert.deepEqual(await store.nfcCard(scope, card), { cardUid: 'card-1', principalId: actor, revoked: false, shared: false });
  const audits = await prisma.audit_logs.findMany({ where: { tenant_id: scope.tenantId, school_id: scope.organizationId, resource_id: challenge.challengeId } });
  assert.equal(audits.length, 1);
  assert.deepEqual(audits[0].changes, { challenge_id: challenge.challengeId, session_id: sessionId });
  console.log('PASS evidence persistence: qrChallenge, issueQrChallenge, nfcReader, nfcCard; exact replay and one atomic audit; no attendance decision');
  assert.deepEqual(await reads.recordAggregate(scope, sessionId), { sessionId, rosterVersion: 0, policyVersion: 0, baseVersion: 0, decisions: {}, committedIntentIds: [] });
  assert.equal(await reads.findPublicationByKey(scope, batch, 'idem-0002'), null);
  assert.deepEqual(await reads.publicationVersions(scope, offering, period), []);
  const versions = [{ batchId: batch, version: 1, status: 'published', deliveryByRecipient: { [actor]: 'pending' } }];
  await db.query('UPDATE course_session_batches SET publication_version=1,publication_data=$1 WHERE tenant_id=$2 AND organization_id=$3 AND id=$4', [JSON.stringify(versions), scope.tenantId, scope.organizationId, batch]);
  await db.query(`INSERT INTO course_attendance_receipts(tenant_id,organization_id,operation,resource_id,actor_id,intent_id,idempotency_key,payload_digest,result)
    VALUES($1,$2,'batch.publish',$3,$4,'publish-1','idem-0002','published','{}')`, [scope.tenantId, scope.organizationId, batch, actor]);
  assert.deepEqual(await reads.publicationVersions(scope, offering, period), versions);
  assert.deepEqual(await reads.findPublicationByKey(scope, batch, 'idem-0002'), { batchId: batch, idempotencyKey: 'idem-0002', offeringId: offering, periodId: period, timetableVersion: 1, payloadDigest: 'published' });
  const learner = '99999999-9999-4999-8999-999999999999';
  const record = '99999999-9999-4999-8999-999999999998';
  await db.exec('RESET ROLE');
  await db.query("INSERT INTO students(id,tenant_id,organization_id,admission_number,first_name,last_name) VALUES($1,$2,$3,'AT-R6','Test','Learner')", [learner, scope.tenantId, scope.organizationId]);
  await db.exec('SET ROLE service_role');
  await db.query(`INSERT INTO course_attendance(id,tenant_id,organization_id,session_id,learner_id,state,roster_version,policy_version,base_version,intent_id,decided_by,capture_time)
    VALUES($1,$2,$3,$4,$5,'absent',1,1,1,'record-1',$6,'{}')`, [record, scope.tenantId, scope.organizationId, sessionId, learner, actor]);
  await db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
    VALUES($1,$2,$3,2,1,'present','Verified correction','correction-1',$4,'{}')`, [scope.tenantId, scope.organizationId, record, actor]);
  const aggregate = await reads.recordAggregate(scope, sessionId);
  assert.deepEqual(aggregate.decisions, { [learner]: 'present' });
  assert.deepEqual(aggregate.committedIntentIds, ['record-1', 'correction-1']);
  assert.equal((await db.query('SELECT state FROM course_attendance WHERE tenant_id=$1 AND organization_id=$2 AND id=$3', [scope.tenantId, scope.organizationId, record])).rows[0].state, 'absent');
  console.log('PASS reads persistence: findPublicationByKey, publicationVersions, recordAggregate; explicit empty aggregate and retained recipient delivery');
  console.log('PASS aggregate persistence: latest correction projected; sealed original and both intent identities retained');
  for (const foreign of [{ ...scope, tenantId: otherTenant }, { ...scope, organizationId: otherSchool }]) {
    assert.equal(await store.qrChallenge(foreign, challenge.challengeId), null);
    assert.equal(await store.nfcReader(foreign, reader), null);
    assert.equal(await store.nfcCard(foreign, card), null);
    await assert.rejects(store.issueQrChallenge(foreign, sessionId, { ...challenge, tenantId: foreign.tenantId, schoolId: foreign.organizationId }), /Not found/);
    assert.equal(await reads.recordAggregate(foreign, sessionId), null);
    assert.equal(await reads.findPublicationByKey(foreign, batch, 'idem-0002'), null);
    assert.deepEqual(await reads.publicationVersions(foreign, offering, period), []);
  }
  console.log('PASS evidence and reads scope: every method refuses foreign tenant and school');
  await db.exec(`RESET ROLE; CREATE FUNCTION public.r6_qr_refuse_audit() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF NEW.action='tertiary_attendance.qr.issued' THEN RAISE EXCEPTION 'fixture audit unavailable'; END IF; RETURN NEW; END; $$;
    CREATE TRIGGER r6_qr_audit BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.r6_qr_refuse_audit(); SET ROLE service_role`);
  const second = { ...challenge, challengeId: '77777777-7777-4777-8777-777777777778' };
  await assert.rejects(store.issueQrChallenge(scope, sessionId, second), /fixture audit unavailable/);
  assert.equal(await store.qrChallenge(scope, second.challengeId), null);
  console.log('PASS evidence rollback: unavailable audit leaves no challenge');
  console.log('PASS tertiary attendance evidence and reads persistence');
} finally { await prisma.$disconnect(); await pool.end(); await db.close(); }
