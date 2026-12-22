import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const { db, files, failures } = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)));
try {
  assert.deepEqual(failures, [], JSON.stringify(failures));
  console.log(`PASS: whole-chain PGlite replay (${files.length} migrations, zero failures)`);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const [tenant, school, actor, subject, admin, grant, program, student, enrolment, staff, project] =
    Array.from({ length: 11 }, (_, n) => id(n + 1));
  await db.exec(`
    SET TIME ZONE 'UTC';
    INSERT INTO tenants(id,name,type,slug,country_code)
      VALUES ('${tenant}','Synthetic institution','school','panels-proof','KE');
    INSERT INTO organizations(id,tenant_id,name,type)
      VALUES ('${school}','${tenant}','Synthetic school','school');
    INSERT INTO schools(tenant_id,organization_id,name,type)
      VALUES ('${tenant}','${school}','Synthetic school','university');
    INSERT INTO auth.users(id) VALUES ('${actor}'),('${subject}'),('${admin}');
    -- Legacy staff custody still references public.users, not auth.users.
    INSERT INTO public.users(id,tenant_id,email,first_name,last_name)
      VALUES ('${subject}','${tenant}','synthetic@example.invalid','Synthetic','Subject');
    INSERT INTO access_grants(id,tenant_id,organization_id,scope_kind,principal_id,
      operations,purposes,forbidden_purposes,delegable,mfa_condition,effective_from,
      effective_to,status,version,granted_by,intent_id,request_digest,grant_key)
      VALUES ('${grant}','${tenant}','${school}','SCHOOL','${actor}',
        ARRAY['research.panel.appoint','research.panel.end','research.capability.issue','research.capability.revoke'],
        '{}','{}',false,'NONE','2026-12-01','2028-01-01','ACTIVE',1,'${admin}','${id(12)}',repeat('0',64),repeat('0',64));
    INSERT INTO programs(id,tenant_id,organization_id,program_code,program_name,program_type,duration_years)
      VALUES ('${program}','${tenant}','${school}','proof','Synthetic programme','research',1);
    INSERT INTO students(id,tenant_id,organization_id,admission_number,first_name,last_name)
      VALUES ('${student}','${tenant}','${school}','proof','Synthetic','Student');
    INSERT INTO student_program_enrollments(id,tenant_id,student_id,program_id,
      admission_year,expected_completion_year,registration_number)
      VALUES ('${enrolment}','${tenant}','${student}','${program}',2026,2027,'proof');
    INSERT INTO staff(id,tenant_id,organization_id,user_id,staff_number,employee_type,
      designation,gender,phone,hire_date)
      VALUES ('${staff}','${tenant}','${school}','${subject}','proof','academic','Synthetic','unspecified','000','2026-01-01');
    INSERT INTO research_projects(id,tenant_id,student_program_enrollment_id,title,research_type,supervisor_id,keywords)
      VALUES ('${project}','${tenant}','${enrolment}','Synthetic project','research','${staff}','{}');
  `);
  const panel = id(20);
  const capability = id(21);
  await db.exec(`
    INSERT INTO research_panel_members(id,tenant_id,organization_id,project_id,staff_id,valid_from,valid_to)
      VALUES ('${panel}','${tenant}','${school}','${project}','${staff}','2026-12-23','2027-01-23');
    INSERT INTO research_capability_grants(id,tenant_id,organization_id,user_id,capability,valid_from,valid_to,recorded_by)
      VALUES ('${capability}','${tenant}','${school}','${subject}','research.ethics.approve','2026-12-23','2027-01-23','${actor}');
  `);
  async function decision(n, action, resource, base = null, overrides = {}) {
    const panelAction = action === 'appoint' || action === 'end';
    const values = {
      id: id(n), tenant_id: tenant, organization_id: school, subject_user_id: subject,
      actor_id: actor, approver_grant_id: grant, action, project_id: panelAction ? project : null,
      capability: panelAction ? null : 'research.ethics.approve', resource_id: resource,
      supersedes_id: base, reason: 'Institution decision', evidence: 'Recorded review',
      provenance: 'Synthetic register item 1', valid_from: base ? '2026-12-24' : '2026-12-23',
      valid_to: '2027-01-23', intent_id: id(n + 100), request_content: 'synthetic request',
      ...overrides,
    };
    const columns = Object.keys(values);
    await db.query(`INSERT INTO research_governance_decisions (${columns.join(',')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(values));
  }
  await decision(30, 'appoint', panel);
  await decision(31, 'end', panel, id(30));
  await decision(32, 'issue', capability);
  await decision(33, 'revoke', capability, id(32));
  const { rows } = await db.query('SELECT action,reason,evidence,provenance FROM research_governance_decisions ORDER BY id');
  assert.deepEqual(rows.map((r) => r.action), ['appoint', 'end', 'issue', 'revoke']);
  assert.ok(rows.every((r) => r.reason === 'Institution decision' && r.evidence === 'Recorded review' && r.provenance === 'Synthetic register item 1'));
  const original = await db.query('SELECT revoked_at,valid_to FROM research_capability_grants WHERE id=$1', [capability]);
  assert.equal(original.rows[0].revoked_at, null);
  assert.equal(new Date(original.rows[0].valid_to).toISOString(), '2027-01-23T00:00:00.000Z');
  console.log('PASS: appoint/end and issue/revoke persist linked reasoned facts; original grants unchanged');
  await assert.rejects(decision(34, 'issue', capability, null, { actor_id: subject }), /check constraint/);
  await assert.rejects(decision(35, 'issue', capability, null, { reason: ' ' }), /check constraint/);
  await assert.rejects(decision(36, 'issue', capability, null, { capability: 'unknown' }), /check constraint/);
  await assert.rejects(decision(37, 'revoke', capability, id(32)), /unique constraint/);
  await assert.rejects(decision(38, 'issue', capability, null, { valid_to: '2020-01-01' }), /check constraint/);
  await assert.rejects(decision(39, 'issue', capability, null, { intent_id: id(132) }), /unique constraint/);
  console.log('PASS: self-decision, missing reason, unknown capability, duplicate ending, invalid window and reused intent refused');
  for (const sql of [
    "UPDATE research_governance_decisions SET reason='changed'",
    'DELETE FROM research_governance_decisions',
    'TRUNCATE research_governance_decisions',
  ]) await assert.rejects(db.exec(sql), /RESEARCH_GOVERNANCE_APPEND_ONLY/);
  console.log('PASS: UPDATE, DELETE and TRUNCATE refuse append-only history');
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.exec('SELECT * FROM public.research_governance_decisions'), /permission denied/);
  await db.exec('RESET ROLE');
  const rls = await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='research_governance_decisions'::regclass");
  assert.equal(rls.rows[0].relrowsecurity, true);
  console.log('PASS: RLS enabled and authenticated business-data access refused');
} finally {
  await db.close();
}
