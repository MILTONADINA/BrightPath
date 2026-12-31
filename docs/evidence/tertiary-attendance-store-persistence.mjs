// Local in-process PostgreSQL proof; no server, provider or migration apply.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { actualColumns, compare, expectedColumns, replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const migration = '20261230000600_tertiary_attendance_store.sql';
const tenant = '11111111-1111-4111-8111-111111111111';
const school = '22222222-2222-4222-8222-222222222222';
const otherSchool = '22222222-2222-4222-8222-222222222223';
const otherTenant = '11111111-1111-4111-8111-111111111112';
const batch = '33333333-3333-4333-8333-333333333333';
const session = '44444444-4444-4444-8444-444444444444';
const learner = '55555555-5555-4555-8555-555555555555';
const actor = '88888888-8888-4888-8888-888888888888';
const record = '66666666-6666-4666-8666-666666666666';
const { db, files, failures } = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)));
try {
  assert.ok(files.length > 700, 'whole migration chain required');
  assert.deepEqual(failures, []);
  console.log(`PASS whole-chain replay: migrations=${files.length}; failures=0`);
  const tables = [
    'course_session_batches', 'course_sessions', 'course_session_versions',
    'course_attendance', 'course_attendance_corrections', 'attendance_capture_signals',
    'attendance_qr_challenges', 'attendance_nfc_readers', 'attendance_nfc_cards',
    'attendance_nfc_batches', 'attendance_remarks', 'course_attendance_receipts',
  ];
  for (const name of tables) {
    const { rows } = await db.query('SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass($1)', [`public.${name}`]);
    assert.deepEqual(rows, [{ relrowsecurity: true }], `${name}: table exists with RLS`);
  }
  const expected = expectedColumns(readFileSync(new URL('../../backend/prisma/schema.prisma', import.meta.url), 'utf8'));
  const scopedModels = { ...expected, models: expected.models.filter(model => tables.includes(model.table)) };
  assert.equal(scopedModels.models.length, tables.length);
  const drift = compare(scopedModels, await actualColumns(db));
  assert.deepEqual(drift.mismatches, []);
  console.log(`PASS Prisma scalar parity: tables=${tables.length}; columns=${drift.columns}; mismatches=0`);
  for (const [id, slug] of [[tenant, 'attendance-store'], [otherTenant, 'attendance-store-other']]) {
    await db.query("INSERT INTO tenants(id,name,type,slug,country_code) VALUES($1,'Fixture','school',$2,'KE')", [id, slug]);
  }
  for (const id of [school, otherSchool]) {
    await db.transaction(async tx => {
      await tx.query("INSERT INTO organizations(id,tenant_id,name,type) VALUES($1,$2,'Fixture school','school')", [id, tenant]);
      await tx.query("INSERT INTO schools(tenant_id,organization_id,name) VALUES($1,$2,'Fixture school')", [tenant, id]);
    });
  }
  await db.query("INSERT INTO users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,'attendance@example.test','Test','Actor')", [actor, tenant]);
  await db.query("INSERT INTO students(id,tenant_id,organization_id,admission_number,first_name,last_name) VALUES($1,$2,$3,'AT-1','Test','Learner')", [learner, tenant, school]);
  // Parent identities are genuine domain rows. All child references preserve both scope columns.
  const { rows: [course] } = await db.query("INSERT INTO courses(tenant_id,course_code,course_name,credit_hours,level) VALUES($1,'AT-1','Attendance fixture',1,1) RETURNING id", [tenant]);
  const { rows: [year] } = await db.query("INSERT INTO academic_years(tenant_id,name,start_date,end_date,status) VALUES($1,'2027','2027-01-01','2027-12-31','active') RETURNING id", [tenant]);
  const { rows: [offering] } = await db.query('INSERT INTO course_offerings(tenant_id,organization_id,course_id,academic_year_id,semester) VALUES($1,$2,$3,$4,1) RETURNING id', [tenant, school, course.id, year.id]);
  const { rows: [period] } = await db.query(`INSERT INTO tertiary_academic_period_versions
    (tenant_id,organization_id,period_key,version,model,timezone,start_date,end_date,registration_start,registration_end,add_drop_end,exam_start,exam_end,result_publication_date,effective_from,intent_id,actor_id)
    VALUES($1,$2,'2027-S1',1,'semester','Africa/Nairobi','2027-01-01','2027-06-30','2027-01-01','2027-01-15','2027-01-20','2027-06-01','2027-06-20','2027-06-30','2027-01-01','period-1',$3) RETURNING id`, [tenant, school, actor]);
  await db.exec('SET ROLE service_role');
  await db.query(`INSERT INTO course_session_batches(id,tenant_id,organization_id,offering_id,period_id,timetable_version,idempotency_key,intent_id,payload_digest,created_by,sessions)
    VALUES($1,$2,$3,$4,$5,1,'idem-0001','draft-1','fixture',$6,'[]')`, [batch, tenant, school, offering.id, period.id, actor]);
  await db.query(`INSERT INTO course_sessions(id,tenant_id,organization_id,batch_id,offering_id,period_id,session_kind,starts_at,ends_at,timezone,calendar_version,staff_assignment_id,session_data)
    VALUES($1,$2,$3,$4,$5,$6,'lecture','2027-02-01T08:00:00Z','2027-02-01T09:00:00Z','Africa/Nairobi','1',NULL,'{}')`, [session, tenant, school, batch, offering.id, period.id]);
  await db.query(`INSERT INTO course_attendance(id,tenant_id,organization_id,session_id,learner_id,state,roster_version,policy_version,base_version,intent_id,decided_by,capture_time)
    VALUES($1,$2,$3,$4,$5,'present',1,1,1,'record-1',$6,'{}')`, [record, tenant, school, session, learner, actor]);
  if (process.env.TERTIARY_STORE_MUTATION === 'seal') {
    await db.exec('RESET ROLE; ALTER TABLE course_attendance DISABLE TRIGGER course_attendance_seal; SET ROLE service_role');
  }
  await assert.rejects(db.query("UPDATE course_attendance SET state='absent' WHERE tenant_id=$1 AND organization_id=$2 AND id=$3", [tenant, school, record]), /sealed attendance is append-only/);
  await assert.rejects(db.query('DELETE FROM course_attendance WHERE tenant_id=$1 AND organization_id=$2 AND id=$3', [tenant, school, record]), /sealed attendance is append-only/);
  console.log('PASS seal: UPDATE and DELETE refused on committed attendance');
  await assert.rejects(db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
    VALUES($1,$2,$3,2,1,'absent','  ','correction-empty',$4,'{}')`, [tenant, school, record, actor]), /check constraint/);
  await db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
    VALUES($1,$2,$3,2,1,'absent','Verified correction','correction-1',$4,'{}')`, [tenant, school, record, actor]);
  await assert.rejects(db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
    VALUES($1,$2,$3,2,1,'late','Stale correction','correction-2',$4,'{}')`, [tenant, school, record, actor]), /attendance correction prior version conflict/);
  assert.equal((await db.query('SELECT state FROM course_attendance WHERE tenant_id=$1 AND organization_id=$2 AND id=$3', [tenant, school, record])).rows[0].state, 'present');
  console.log('PASS corrections: mandatory reason, unique successor, original retained');
  await assert.rejects(db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
    VALUES($1,$2,$3,4,3,'late','Skipped predecessor','correction-gap',$4,'{}')`, [tenant, school, record, actor]), /attendance correction prior version conflict/);
  await db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,changed_by)
    VALUES($1,$2,$3,1,'published',$4)`, [tenant, school, session, actor]);
  await assert.rejects(db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,supersedes_version,changed_by,reason)
    VALUES($1,$2,$3,2,'corrected',1,$4,NULL)`, [tenant, school, session, actor]), /check constraint/);
  await db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,supersedes_version,changed_by,reason)
    VALUES($1,$2,$3,2,'corrected',1,$4,'Session correction')`, [tenant, school, session, actor]);
  await assert.rejects(db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,supersedes_version,changed_by,reason)
    VALUES($1,$2,$3,4,'corrected',3,$4,'Missing predecessor')`, [tenant, school, session, actor]), /foreign key constraint/);
  await db.query(`INSERT INTO attendance_capture_signals(tenant_id,organization_id,session_id,intent_id,method,learner_id,outcome,signal_data)
    VALUES($1,$2,$3,'signal-1','manual',$4,'accepted_as_evidence','{}')`, [tenant, school, session, learner]);
  await db.query(`INSERT INTO attendance_qr_challenges(tenant_id,organization_id,session_id,offering_id,issuer_id,expires_at,challenge_data)
    VALUES($1,$2,$3,$4,$5,'2027-02-01T08:01:00Z','{}')`, [tenant, school, session, offering.id, actor]);
  const { rows: [reader] } = await db.query(`INSERT INTO attendance_nfc_readers(tenant_id,organization_id,registered,attested)
    VALUES($1,$2,true,true) RETURNING id`, [tenant, school]);
  await db.query(`INSERT INTO attendance_nfc_cards(tenant_id,organization_id,card_uid,principal_id)
    VALUES($1,$2,'card-1',$3)`, [tenant, school, learner]);
  await db.query(`INSERT INTO attendance_nfc_batches(tenant_id,organization_id,session_id,reader_id,intent_id,batch_data)
    VALUES($1,$2,$3,$4,'nfc-1','{}')`, [tenant, school, session, reader.id]);
  await db.query(`INSERT INTO attendance_remarks(tenant_id,organization_id,record_id,version,purpose,audience,retention_days,author_id,text,intent_id)
    VALUES($1,$2,$3,1,'attendance','lecturer',7,$4,'Fixture remark','remark-1')`, [tenant, school, record, actor]);
  await db.query(`INSERT INTO course_attendance_receipts(tenant_id,organization_id,operation,resource_id,actor_id,intent_id,idempotency_key,payload_digest,result)
    VALUES($1,$2,'fixture',$3,$4,'receipt-1','idem-0002','fixture','{}')`, [tenant, school, record, actor]);
  console.log('PASS schema insert compatibility: every new table accepts a same-school row');
  const immutableTables = ['course_attendance', 'course_attendance_corrections', 'course_session_versions', 'attendance_capture_signals', 'attendance_qr_challenges', 'attendance_nfc_batches', 'attendance_remarks', 'course_attendance_receipts'];
  for (const name of immutableTables) {
    await assert.rejects(db.query(`UPDATE public.${name} SET id=id WHERE tenant_id=$1 AND organization_id=$2`, [tenant, school]), /sealed attendance is append-only/);
    await assert.rejects(db.query(`DELETE FROM public.${name} WHERE tenant_id=$1 AND organization_id=$2`, [tenant, school]), /sealed attendance is append-only/);
  }
  console.log('PASS service-role persistence: scoped inserts succeed; every immutable table refuses UPDATE and DELETE');
  await db.exec('RESET ROLE');
  for (const name of immutableTables) {
    await assert.rejects(db.exec(`TRUNCATE public.${name} CASCADE`), /sealed attendance is append-only/);
  }
  console.log('PASS append-only triggers: owner TRUNCATE refused on every immutable table');
  if (process.env.TERTIARY_STORE_MUTATION === 'scope') {
    await db.exec('ALTER TABLE attendance_capture_signals DROP CONSTRAINT attendance_capture_signals_session_scope_fk');
  }
  for (const [t, s] of [[tenant, otherSchool], [otherTenant, school]]) {
    await assert.rejects(db.query(`INSERT INTO attendance_capture_signals(tenant_id,organization_id,session_id,intent_id,method,learner_id,outcome,signal_data)
      VALUES($1,$2,$3,'foreign-signal','manual',$4,'accepted_as_evidence','{}')`, [t, s, session, learner]), /foreign key constraint/);
  }
  console.log('PASS scope: cross-school and cross-tenant signal references refused');
  await db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE authenticated');
    for (const name of tables) {
      await assert.rejects(tx.query(`SELECT * FROM public.${name}`), /permission denied/);
      // A permission error aborts this transaction, so isolate each check below instead.
      break;
    }
  }).catch(error => { if (!/current transaction is aborted/.test(error.message)) throw error; });
  for (const name of tables) {
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('SET LOCAL ROLE authenticated');
      await tx.query(`SELECT * FROM public.${name}`);
    }), /permission denied/);
  }
  console.log('PASS direct-client refusal: every new table denies authenticated access');
  for (const name of tables) {
    assert.equal((await db.query("SELECT has_table_privilege('service_role',$1,'TRUNCATE') AS allowed", [`public.${name}`])).rows[0].allowed, false, `${name}: provider cannot truncate`);
  }
  console.log('PASS append-only custody: service_role cannot truncate any new table');
  for (const name of tables) {
    await db.transaction(async tx => {
      await tx.exec(`GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.${name} TO authenticated; SET LOCAL ROLE authenticated`);
      assert.deepEqual((await tx.query(`SELECT * FROM public.${name}`)).rows, [], `${name}: RLS denies independently of privileges`);
    });
  }
  console.log('PASS RLS isolation: granting SELECT still reveals zero rows on every new table');
  assert.ok(files.includes(migration));
  console.log('PASS tertiary attendance schema persistence');
} finally {
  await db.close();
}
