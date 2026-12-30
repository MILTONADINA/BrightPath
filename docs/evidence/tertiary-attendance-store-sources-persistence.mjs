import assert from 'node:assert/strict';
import Module from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';
const h = await harness();
try {
  const file = fileURLToPath(new URL('../../backend/src/tertiary-attendance/tertiary-attendance-prisma-sources.helper.ts', import.meta.url));
  let source = readFileSync(file,'utf8');
  if (process.env.TERTIARY_SOURCE_MUTATION === 'scope') source = source.replace('AND s.organization_id = ${scope.organizationId}::uuid','');
  const loaded = new Module(file); loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(fileURLToPath(new URL('../../backend/src/tertiary-attendance/', import.meta.url)));
  loaded._compile(h.compiler.compile(source,file),file);
  const store = new loaded.exports.PrismaTertiaryAttendanceSources(h.prisma);
  assert.equal(await store.offeringFacts(h.scope,h.offering,h.period),null);
  assert.equal(await store.currentTimetableVersion(h.scope,h.offering,h.period),null);
  const year = (await h.db.query('SELECT academic_year_id FROM course_offerings WHERE id=$1',[h.offering])).rows[0].academic_year_id;
  const term = (await h.db.query(`INSERT INTO terms(tenant_id,academic_year_id,name,number,start_date,end_date) VALUES($1,$2,'Term fixture',1,'2027-01-01','2027-06-30') RETURNING id`,[h.scope.tenantId,year])).rows[0].id;
  const calendar = (await h.db.query(`INSERT INTO academic_calendar_versions(tenant_id,organization_id,academic_year_id,version_no,status,created_by)
    VALUES($1,$2,$3,1,'draft',$4) RETURNING id`,[h.scope.tenantId,h.scope.organizationId,year,h.actor])).rows[0].id;
  await h.db.query(`INSERT INTO academic_calendar_terms(tenant_id,organization_id,version_id,term_no,label,starts_on,ends_on)
    VALUES($1,$2,$3,1,'Fixture','2027-01-01','2027-06-30')`,[h.scope.tenantId,h.scope.organizationId,calendar]);
  await h.db.query('SELECT academic_calendar_publish($1::uuid,$2::uuid,$3::uuid,$4::uuid)',[h.scope.tenantId,h.scope.organizationId,calendar,h.actor]);
  const schedulePolicy = (await h.db.query(`INSERT INTO timetable_policy_versions(tenant_id,organization_id,version_no,allocation_model,collision_rule,margin_before_min,margin_after_min,notice_minutes,custody_minutes,accommodation_version,max_slots_per_version,max_slots_per_request,intent_id,created_by)
    VALUES($1,$2,1,'personal_registration','reject',0,0,0,1,1,1,1,gen_random_uuid(),$3) RETURNING id`,[h.scope.tenantId,h.scope.organizationId,h.actor])).rows[0].id;
  const draft = (await h.db.query(`INSERT INTO timetable_versions(tenant_id,organization_id,period_id,state,name,school_timezone,policy_version_id,created_by)
    VALUES($1,$2,$3,'draft','Fixture','Africa/Nairobi',$4,$5) RETURNING id`,[h.scope.tenantId,h.scope.organizationId,term,schedulePolicy,h.actor])).rows[0].id;
  const published = (await h.db.query(`INSERT INTO timetable_versions(tenant_id,organization_id,period_id,version_no,state,name,school_timezone,policy_version_id,source_draft_id,published_at,published_by,publish_intent_id,created_by)
    VALUES($1,$2,$3,1,'published','Fixture','Africa/Nairobi',$4,$5,now(),$6,gen_random_uuid(),$6) RETURNING id`,[h.scope.tenantId,h.scope.organizationId,term,schedulePolicy,draft,h.actor])).rows[0].id;
  await h.db.query(`INSERT INTO timetable_publication_pointer(tenant_id,organization_id,period_id,version_id,pointer_version) VALUES($1,$2,$3,$4,1)`,[h.scope.tenantId,h.scope.organizationId,term,published]);
  const values = [h.scope.tenantId,h.scope.organizationId,h.offering,h.period,term,calendar,h.actor];
  await h.db.query(`INSERT INTO course_attendance_source_pins(tenant_id,organization_id,offering_id,period_id,timetable_period_id,calendar_version_id,actor_id,reason,intent_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,'Exact institution source linkage','source-r7')`,values);
  assert.deepEqual(await store.offeringFacts(h.scope,h.offering,h.period),{
    offeringId:h.offering,periodId:h.period,periodStartIso:'2026-12-31T21:00:00.000Z',periodEndIso:'2027-06-30T21:00:00.000Z',
    timetableVersion:1,timezone:'Africa/Nairobi',calendarVersion:calendar,
  });
  assert.equal(await store.currentTimetableVersion(h.scope,h.offering,h.period),1);
  for (const scope of [{...h.scope,tenantId:h.otherTenant},{...h.scope,organizationId:h.otherSchool}]) {
    assert.equal(await store.offeringFacts(scope,h.offering,h.period),null);
    assert.equal(await store.currentTimetableVersion(scope,h.offering,h.period),null);
  }
  await assert.rejects(h.db.query('UPDATE course_attendance_source_pins SET reason=$1 WHERE offering_id=$2',['Edited',h.offering]),/append.only/);
  await assert.rejects(h.db.query(`INSERT INTO course_attendance_source_pins(tenant_id,organization_id,offering_id,period_id,timetable_period_id,calendar_version_id,actor_id,reason,intent_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,'Foreign school','source-r7-2')`,[h.scope.tenantId,h.otherSchool,...values.slice(2)]),/foreign key/);
  await h.db.query("UPDATE timetable_versions SET state='withdrawn' WHERE id=$1",[published]);
  assert.equal(await store.currentTimetableVersion(h.scope,h.offering,h.period),null);
  assert.equal(await store.offeringFacts(h.scope,h.offering,h.period),null);
  await h.db.exec('GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.course_attendance_source_pins TO authenticated');
  await h.db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE authenticated');
    assert.equal((await tx.query('SELECT count(*)::int n FROM public.course_attendance_source_pins')).rows[0].n,0);
  });
  await assert.rejects(h.db.exec('TRUNCATE course_attendance_source_pins'), /append.only/);
  console.log('PASS attendance source RLS: authenticated cannot read stored pins even with SELECT grant; truncate refused');
  console.log('PASS attendance sources: currentTimetableVersion and offeringFacts use exact source pins, current published pointer, school-local half-open dates and calendar identity');
  console.log('PASS attendance sources: foreign tenant and school, missing linkage and withdrawn publication return null; source pins are immutable');
  console.log('PASS tertiary attendance source persistence');
} finally { await h.prisma.$disconnect(); await h.pool.end(); await h.db.close(); }
