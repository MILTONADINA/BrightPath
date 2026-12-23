// Host-only whole-chain proof of the three governed lifecycles (real Prisma over PGlite).
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';

const h = await harness();
const { db, prisma, require, scope, actor, otherTenant, otherSchool } = h;
const source = name => fileURLToPath(new URL(`../../backend/src/attendance/${name}`, import.meta.url));
const { AttendanceNamedApprovers } = require(source('../tertiary-attendance/tertiary-attendance-policy.helper.ts'));

const t = scope.tenantId, o = scope.organizationId;
const second = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const me = { tenantId: t, organizationId: o, userId: actor };
const foreign = [{ ...me, tenantId: otherTenant }, { ...me, organizationId: otherSchool }];
class Named extends AttendanceNamedApprovers { isNamedApprover() { return Promise.resolve(true); } }
let failed = 0;
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}: ${String(error.message).split('\n').filter(Boolean).slice(0, 3).join(' / ').slice(0, 260)}`);
  }
}
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const uuid = n => `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;
const refused = (promise, pattern) => assert.rejects(promise, error => {
  assert.match(`${error.code ?? ''} ${error.message}`, pattern);
  return true;
});

try {
  for (const id of [actor, second]) {
    await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2) ON CONFLICT (id) DO NOTHING', [id, `${id}@example.test`]);
  }
  await db.query('INSERT INTO users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [second, t, 'second@example.test', 'Test', 'Second']);
  await db.query("INSERT INTO user_roles(user_id,tenant_id,organization_id,role) VALUES($1,$2,$3,'teacher')", [second, t, o]);
  await db.exec('SET ROLE service_role');

  // ---- J147 capability grants ----
  const { TertiaryGrantLifecycleService } = require(source('tertiary-grant-lifecycle.service.ts'));
  const { recheckTertiaryCapability } = require(source('tertiary-grant-recheck.helper.ts'));
  const grants = new TertiaryGrantLifecycleService(prisma, new Named());
  const capability = 'tertiary.analytics.engagement.read';
  const request = { intent_id: uuid(1), user_id: second, capability, expires_at: '2099-01-01T00:00:00Z', reason: 'Fixture duty' };
  const holder = { ...me, userId: second };
  const recheck = who => prisma.$transaction(tx => recheckTertiaryCapability(tx, who, capability));
  let grant;
  await check('J147 grant is recorded once and replayed', async () => {
    await refused(recheck(holder), /CAPABILITY/);
    grant = await grants.grant(me, request);
    assert.equal((await grants.grant(me, request)).id, grant.id);
    assert.equal((await one('SELECT count(*)::int n FROM tertiary_attendance_capability_grants')).n, 1);
    await recheck(holder);
  });
  await check('J147 self grant is refused by the service and the database', async () => {
    await refused(grants.grant(me, { ...request, intent_id: uuid(2), user_id: actor }), /Nobody approves/);
    await refused(db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,expires_at,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$3,'2099-01-01',$5,$6,'d')`, [t, o, actor, capability, 'r', uuid(3)]), /not_self/);
  });
  await check('J147 another tenant and another school read and write nothing', async () => {
    for (const who of foreign) {
      await refused(grants.grant(who, { ...request, intent_id: uuid(4) }), /Not found/);
      await refused(grants.revoke(who, grant.id, { intent_id: uuid(5), reason: 'x' }), /Not found/);
      await refused(recheck({ ...who, userId: second }), /CAPABILITY/);
    }
    assert.equal((await grants.list({ ...me, organizationId: otherSchool }, {})).data.length, 0);
    assert.equal((await one('SELECT count(*)::int n FROM tertiary_attendance_capability_grants WHERE revoked_at IS NULL')).n, 1);
  });
  await check('J147 the database refuses edits, deletes, truncation and an unwindowed grant', async () => {
    await refused(db.query('UPDATE tertiary_attendance_capability_grants SET expires_at=$1', ['2100-01-01']), /grant_append_only/);
    await refused(db.query('DELETE FROM tertiary_attendance_capability_grants'), /grant_append_only|permission denied/);
    await refused(db.query('TRUNCATE tertiary_attendance_capability_grants'), /grant_append_only|permission denied/);
    await refused(db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$5,'r',$6,'d')`, [t, o, second, capability, actor, uuid(6)]), /attributed/);
  });
  await check('J147 revocation is applied once and ends authority', async () => {
    const revocation = { intent_id: uuid(7), reason: 'Left the post' };
    const after = await grants.revoke(me, grant.id, revocation);
    assert.equal(after.revoked_by, actor);
    assert.equal((await grants.revoke(me, grant.id, revocation)).id, grant.id);
    await refused(grants.revoke(me, grant.id, { intent_id: uuid(8), reason: 'again' }), /already revoked/);
    await refused(recheck(holder), /CAPABILITY/);
  });
  await check('J147 an expired grant denies by the database clock', async () => {
    await db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,granted_at,expires_at,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$5,'2020-01-01','2021-01-01','r',$6,'d')`, [t, o, second, capability, actor, uuid(9)]);
    await refused(recheck(holder), /CAPABILITY/);
  });
  await check('J147 a new window after revocation is accepted', async () => {
    await grants.grant(me, { ...request, intent_id: uuid(10) });
    await recheck(holder);
    await refused(grants.grant(me, { ...request, intent_id: uuid(11) }), /current grant exists/);
  });

  // ---- J148 policy rules ----
  const { TertiaryRuleLifecycleService } = require(source('tertiary-rule-lifecycle.service.ts'));
  const { loadApprovedRule } = require(source('tertiary-policy-rules.helper.ts'));
  const rules = new TertiaryRuleLifecycleService(prisma, new Named());
  const drafter = { ...me, userId: second };
  const excuse = { reason_categories: ['medical'], denominator_effects: ['excluded'], minimum_evidence_required: false };
  const draftRequest = { intent_id: uuid(20), kind: 'EXCUSE', rule: excuse };
  const inForce = (id, who = me) => loadApprovedRule(prisma, who, 'EXCUSE', id, new Date(Date.now() + 1000));
  let v1, v2;
  await check('J148 draft and two-person publication', async () => {
    v1 = await rules.draft(drafter, draftRequest);
    assert.equal((await rules.draft(drafter, draftRequest)).id, v1.id);
    assert.equal(await inForce(v1.id), null);
    await refused(rules.publish(drafter, v1.id, { intent_id: uuid(21), reason: 'r' }), /Nobody approves/);
    const published = await rules.publish(me, v1.id, { intent_id: uuid(22), reason: 'Senate minute' });
    assert.equal(published.status, 'APPROVED');
    assert.equal((await rules.publish(me, v1.id, { intent_id: uuid(22), reason: 'Senate minute' })).id, v1.id);
    assert.equal((await inForce(v1.id)).version_no, 1);
  });
  await check('J148 the successor alone is in force', async () => {
    v2 = await rules.draft(drafter, { ...draftRequest, intent_id: uuid(23), rule: { ...excuse, minimum_evidence_required: true } });
    assert.equal(v2.version_no, 2);
    await rules.publish(me, v2.id, { intent_id: uuid(24), reason: 'Revision' });
    assert.equal(await inForce(v1.id), null);
    assert.equal((await inForce(v2.id)).version_no, 2);
    await refused(rules.publish(me, v1.id, { intent_id: uuid(25), reason: 'again' }), /Only a draft/);
  });
  await check('J148 another tenant and another school read and write nothing', async () => {
    for (const who of foreign) {
      assert.equal(await inForce(v2.id, who), null);
      await refused(rules.publish(who, v2.id, { intent_id: uuid(26), reason: 'x' }), /Not found/);
    }
    // Another tenant cannot write into this school. (Another school of the same
    // tenant has its own approvers and its own rules; it never reaches these.)
    await refused(rules.draft(foreign[0], { ...draftRequest, intent_id: uuid(27) }), /Not found/);
    assert.equal((await rules.list({ ...me, organizationId: otherSchool }, {})).data.length, 0);
    assert.equal((await rules.list(me, { kind: 'EXCUSE' })).data.length, 2);
  });
  await check('J148 the database keeps versions append-only and two-person', async () => {
    await refused(db.query(`UPDATE tertiary_attendance_policy_rules SET rule='{}' WHERE id=$1`, [v2.id]), /rule_append_only/);
    await refused(db.query(`UPDATE tertiary_attendance_policy_rules SET effective_to=effective_to+interval '1 day' WHERE id=$1`, [v1.id]), /rule_append_only/);
    await refused(db.query('DELETE FROM tertiary_attendance_policy_rules'), /rule_append_only|permission denied|violates/);
    const v3 = await rules.draft(drafter, { ...draftRequest, intent_id: uuid(28) });
    await refused(db.query(`UPDATE tertiary_attendance_policy_rules SET status='APPROVED', approved_by=drafted_by, approved_at=now() WHERE id=$1`, [v3.id]), /two_people/);
    await refused(db.query(`INSERT INTO tertiary_attendance_policy_rules(tenant_id,organization_id,kind,version_no,status,rule,drafted_by,draft_intent_id,draft_digest)
      VALUES($1,$2,'EXCUSE',3,'DRAFT','{}',$3,$4,'d')`, [t, o, actor, uuid(29)]), /version_unscoped_key/);
  });

  // ---- J149 engagement indicators ----
  const { TertiaryEngagementComputeService } = require(source('tertiary-engagement-compute.service.ts'));
  const { TertiaryEngagementService } = require(source('tertiary-engagement.service.ts'));
  const compute = new TertiaryEngagementComputeService(prisma);
  const reader = new TertiaryEngagementService(prisma);
  await db.exec('RESET ROLE');
  const offering = h.offering;
  await db.query("INSERT INTO user_roles(user_id,tenant_id,organization_id,role) VALUES($1,$2,$3,'registrar')", [actor, t, o]);
  const learners = [];
  for (let n = 1; n <= 5; n += 1) {
    learners.push((await one("INSERT INTO students(tenant_id,organization_id,admission_number,first_name,last_name) VALUES($1,$2,$3,'Test','Learner') RETURNING id", [t, o, `R10-${n}`])).id);
  }
  const batch = (await one(`INSERT INTO course_session_batches(tenant_id,organization_id,offering_id,period_id,timetable_version,idempotency_key,intent_id,payload_digest,created_by,sessions)
    VALUES($1,$2,$3,$4,1,'r10','r10','d',$5,'[]') RETURNING id`, [t, o, offering, h.period, actor])).id;
  async function session(day, ...states) {
    const id = (await one(`INSERT INTO course_sessions(tenant_id,organization_id,batch_id,offering_id,period_id,session_kind,starts_at,ends_at,timezone,calendar_version,session_data,lifecycle_version)
      VALUES($1,$2,$3,$4,$5,'lecture',$6,$7,'Africa/Nairobi','c','{}',$8) RETURNING id`,
      [t, o, batch, offering, h.period, `${day}T08:00:00Z`, `${day}T09:00:00Z`, states.length])).id;
    for (const [index, state] of states.entries()) {
      await db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,supersedes_version,changed_by,reason)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [t, o, id, index + 1, state, index ? index : null, actor, index ? 'r' : null]);
    }
    for (const learner of learners) {
      await db.query(`INSERT INTO course_session_roster_entries(tenant_id,organization_id,session_id,roster_version,learner_id,unit_key,registered_kinds,added_by)
        VALUES($1,$2,$3,1,$4,'offering','{lecture}',$5)`, [t, o, id, learner, actor]);
    }
    return id;
  }
  async function mark(sessionId, learner, state) {
    return (await one(`INSERT INTO course_attendance(tenant_id,organization_id,session_id,learner_id,state,roster_version,policy_version,base_version,intent_id,decided_by,capture_time)
      VALUES($1,$2,$3,$4,$5,1,1,1,$6,$7,'{}') RETURNING id`, [t, o, sessionId, learner, state, `${sessionId}-${learner}`, actor])).id;
  }
  const held = await session('2026-03-02', 'published', 'completed');
  const draftSession = await session('2026-03-03', 'draft');
  const cancelled = await session('2026-03-04', 'published', 'cancelled');
  await mark(draftSession, learners[0], 'present');
  await mark(cancelled, learners[0], 'present');
  const records = [];
  for (const learner of learners.slice(0, 4)) records.push(await mark(held, learner, 'present'));
  await db.exec('SET ROLE service_role');

  const model = { purpose: 'learner-support', minimum_cohort: 5, purpose_withdrawn: false, bias_evidence_valid: true, interpretation: 'Recorded attendance; prompts a conversation.' };
  const m = await rules.draft(drafter, { intent_id: uuid(40), kind: 'ENGAGEMENT_MODEL', rule: model });
  await rules.publish(me, m.id, { intent_id: uuid(41), reason: 'Approved model' });
  await grants.grant({ ...me, userId: second }, { intent_id: uuid(42), user_id: actor, capability, expires_at: '2099-01-01T00:00:00Z', reason: 'Analytics duty' });
  const ask = n => compute.compute(me, { intent_id: uuid(n), model_rule_id: m.id, offering_id: offering });
  const stored = async () => (await db.query('SELECT * FROM engagement_indicators')).rows;
  await check('J149 four recorded learners are too few: nothing stored', async () => {
    assert.deepEqual(await ask(43), { availability: 'NOT_AVAILABLE', indicator_id: null, reason: 'GROUP_TOO_SMALL' });
    assert.equal((await stored()).length, 0);
    assert.equal((await reader.list(me, { model_rule_id: m.id })).availability, 'NOT_AVAILABLE');
  });
  await check('J149 counts come from held sessions only; unmarked is not a measurement', async () => {
    await mark(held, learners[4], 'unmarked');
    assert.equal((await ask(44)).reason, 'GROUP_TOO_SMALL');
    assert.equal((await stored()).length, 0);
    await db.exec('RESET ROLE');
    await db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
      SELECT tenant_id,organization_id,id,2,1,'absent','Register fix','fix-1',$1,'{}' FROM course_attendance WHERE session_id=$2 AND learner_id=$3`, [actor, held, learners[4]]);
    await db.query(`INSERT INTO course_attendance_corrections(tenant_id,organization_id,record_id,version,prior_version,state,reason,intent_id,corrected_by,capture_time)
      VALUES($1,$2,$3,2,1,'late','Register fix','fix-2',$4,'{}')`, [t, o, records[0], actor]);
    await db.exec('SET ROLE service_role');
    assert.equal((await ask(45)).availability, 'AVAILABLE');
    const [row] = await stored();
    assert.equal(row.cohort_size, 5);
    assert.equal(row.source_complete, true);
    // Every state rests on fewer than five learners: no count and no total.
    assert.deepEqual(row.indicator, { measured: true, sessions: 1, by_state: {}, states_withheld: true });
    const page = await reader.list(me, { model_rule_id: m.id });
    assert.equal(page.availability, 'AVAILABLE');
    assert.equal(page.data[0].published, true);
  });
  await check('J149 a repeat writes nothing', async () => {
    const audits = async () => (await one("SELECT count(*)::int n FROM audit_logs WHERE action='tertiary.engagement.compute'")).n;
    const before = await audits();
    await ask(45);
    await ask(46);
    assert.equal(await audits(), before);
    assert.equal((await stored()).length, 1);
  });
  await check('J149 suppression counts distinct learners, not marks, and leaves small sessions out', async () => {
    await db.exec('RESET ROLE');
    // learners[4] is the only one ever absent: five marks, one person.
    for (let day = 10; day < 15; day += 1) {
      const id = await session(`2026-03-${day}`, 'published', 'completed');
      for (const [index, learner] of learners.entries()) await mark(id, learner, index === 4 && day !== 10 ? 'absent' : 'present');
    }
    const small = await session('2026-03-20', 'published', 'completed');
    await mark(small, learners[0], 'excused');
    await mark(small, learners[1], 'excused');
    await db.exec('SET ROLE service_role');
    assert.equal((await ask(50)).availability, 'AVAILABLE');
    const [row] = await stored();
    // Six qualifying sessions (not the two-person one); present rests on five
    // learners but is withheld with the small states, so nothing subtracts.
    assert.deepEqual(row.indicator, { measured: true, sessions: 6, by_state: {}, states_withheld: true });
    assert.equal(row.source_complete, false);
  });
  await check('J149 an unrecorded ended session marks the source incomplete', async () => {
    await db.exec('RESET ROLE');
    await session('2026-03-05', 'published');
    await db.exec('SET ROLE service_role');
    await ask(47);
    const [row] = await stored();
    assert.equal(row.source_complete, false);
    assert.equal((await reader.list(me, { model_rule_id: m.id })).data[0].indicator, null);
  });
  await check('J149 another tenant and another school read and write nothing', async () => {
    for (const who of foreign) {
      await refused(compute.compute(who, { intent_id: uuid(48), model_rule_id: m.id, offering_id: offering }), /CAPABILITY|Not found/);
      await refused(reader.list(who, { model_rule_id: m.id }), /NOT_FOUND|Not found/);
    }
    assert.equal((await stored()).length, 1);
  });
  await check('J149 the database refuses a figure for fewer than five', async () => {
    await refused(db.query('UPDATE engagement_indicators SET cohort_size=4'), /cohort_floor/);
  });

  await check('AC4 the projected response DTOs keep every field a route returns', async () => {
    const { undeclaredResponseKeys } = require(source('../common/validation/response-projection.ts'));
    const grantDtos = require(source('dto/tertiary-capability-grant.dto.ts'));
    const ruleDtos = require(source('dto/tertiary-policy-rule.dto.ts'));
    const { TertiaryEngagementComputationDto } = require(source('dto/tertiary-engagement.dto.ts'));
    const grantPage = await grants.list(me, {});
    const rulePage = await rules.list(me, {});
    assert.ok(grantPage.data.length > 0 && rulePage.data.length > 0);
    assert.deepEqual(undeclaredResponseKeys(grantDtos.TertiaryCapabilityGrantPageDto, grantPage), []);
    assert.deepEqual(undeclaredResponseKeys(ruleDtos.TertiaryRulePageDto, rulePage), []);
    assert.deepEqual(undeclaredResponseKeys(TertiaryEngagementComputationDto, await ask(49)), []);
  });
} finally {
  await db.exec('RESET ROLE').catch(() => {});
  await prisma.$disconnect();
  await db.close();
}
console.log(failed ? `FAIL r10 persistence: ${failed} checks` : 'PASS r10 persistence: all checks');
process.exitCode = failed ? 1 : 0;
