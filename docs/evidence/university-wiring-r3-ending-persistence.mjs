// Out-of-ledger ending, on the whole committed migration chain in PGlite.
// The write path is the production helpers (transpiled in process); the only
// probe code is a transaction object that turns their `where` objects into SQL.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const require = createRequire(path('../../backend/package.json'));
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      experimentalDecorators: true,
    },
  });
  module._compile(outputText, filename);
};
const panels = '../../backend/src/university/panels/';
const { requireGovernanceSubject } = require(path(`${panels}research-governance-authority.helper.ts`));
const { governanceResource } = require(path(`${panels}research-governance-write.helper.ts`));

const relations = {
  student_program_enrollments: 'student_program_enrollment_id',
  programs: 'program_id',
};

function transaction(db) {
  const condition = (table, where, values) =>
    Object.entries(where)
      .map(([key, value]) => {
        if (value && typeof value === 'object' && 'is' in value) {
          const inner = condition(key, value.is, values);
          return `EXISTS (SELECT 1 FROM public.${key} WHERE ${key}.id = ${table}.${relations[key]} AND ${inner})`;
        }
        if (value === null) return `${table}.${key} IS NULL`;
        values.push(value);
        return `${table}.${key} = $${values.length}`;
      })
      .join(' AND ');
  return new Proxy(
    {},
    {
      get: (_, table) => ({
        findFirst: async ({ where }) => {
          const values = [];
          const sql = `SELECT * FROM public.${table} WHERE ${condition(table, where, values)} LIMIT 1`;
          return (await db.query(sql, values)).rows[0] ?? null;
        },
      }),
    },
  );
}

const { db, files, failures } = await replayChain(path('../../supabase/migrations'));
try {
  assert.deepEqual(failures, [], JSON.stringify(failures));
  console.log(`PASS: whole-chain PGlite replay (${files.length} migrations, zero failures)`);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const [tenant, school, actor, holder, admin, grant, program, student, enrolment, staff, project, otherSchool, otherTenant, otherTenantSchool] =
    Array.from({ length: 14 }, (_, n) => id(n + 1));
  const panel = id(20);
  const capability = id(21);
  /** A failure prints its message only, not the whole statement. */
  const seed = (sql) =>
    db.exec(sql).catch((error) => {
      throw new Error(`seed refused: ${error.message} | ${error.where ?? ''}`);
    });
  await seed(`
    SET TIME ZONE 'UTC';
    INSERT INTO tenants(id,name,type,slug,country_code) VALUES
      ('${tenant}','Synthetic institution','school','ending-proof','KE'),
      ('${otherTenant}','Other institution','school','ending-proof-other','KE');
    INSERT INTO organizations(id,tenant_id,name,type) VALUES
      ('${school}','${tenant}','Synthetic school','school'),
      ('${otherSchool}','${tenant}','Sibling school','school'),
      ('${otherTenantSchool}','${otherTenant}','Other school','school');
    INSERT INTO schools(tenant_id,organization_id,name,type)
      VALUES ('${tenant}','${school}','Synthetic school','university'),
        ('${tenant}','${otherSchool}','Sibling school','university'),
        ('${otherTenant}','${otherTenantSchool}','Other school','university');
    INSERT INTO auth.users(id) VALUES ('${actor}'),('${holder}'),('${admin}');
    INSERT INTO public.users(id,tenant_id,email,first_name,last_name)
      VALUES ('${holder}','${tenant}','synthetic@example.invalid','Synthetic','Holder');
    INSERT INTO access_grants(id,tenant_id,organization_id,scope_kind,principal_id,
      operations,purposes,forbidden_purposes,delegable,mfa_condition,effective_from,
      effective_to,status,version,granted_by,intent_id,request_digest,grant_key)
      VALUES ('${grant}','${tenant}','${school}','SCHOOL','${actor}',
        ARRAY['research.panel.end','research.capability.revoke'],
        '{}','{}',false,'NONE','2026-12-01','2028-01-01','ACTIVE',1,'${admin}','${id(30)}',repeat('0',64),repeat('0',64));
    INSERT INTO programs(id,tenant_id,organization_id,program_code,program_name,program_type,duration_years)
      VALUES ('${program}','${tenant}','${school}','proof','Synthetic programme','research',1);
    INSERT INTO students(id,tenant_id,organization_id,admission_number,first_name,last_name)
      VALUES ('${student}','${tenant}','${school}','proof','Synthetic','Student');
    INSERT INTO student_program_enrollments(id,tenant_id,student_id,program_id,
      admission_year,expected_completion_year,registration_number)
      VALUES ('${enrolment}','${tenant}','${student}','${program}',2026,2027,'proof');
    -- The holder has left: the staff row is closed and there is no role row.
    INSERT INTO staff(id,tenant_id,organization_id,user_id,staff_number,employee_type,
      designation,gender,phone,hire_date,deleted_at)
      VALUES ('${staff}','${tenant}','${school}','${holder}','proof','academic','Synthetic','unspecified','000','2026-01-01',now());
    INSERT INTO research_projects(id,tenant_id,student_program_enrollment_id,title,research_type,supervisor_id,keywords)
      VALUES ('${project}','${tenant}','${enrolment}','Synthetic project','research','${staff}','{}');
    INSERT INTO research_panel_members(id,tenant_id,organization_id,project_id,staff_id,valid_from,valid_to)
      VALUES ('${panel}','${tenant}','${school}','${project}','${staff}','2026-12-23','2027-01-23');
    INSERT INTO research_capability_grants(id,tenant_id,organization_id,user_id,capability,valid_from,valid_to,recorded_by)
      VALUES ('${capability}','${tenant}','${school}','${holder}','research.ethics.approve','2026-12-23','2027-01-23','${actor}');
  `);

  const command = (action, organizationId = school) => ({
    action,
    organizationId,
    subjectUserId: holder,
    ...(action === 'end'
      ? { projectId: project, resourceId: panel }
      : { capability: 'research.ethics.approve', resourceId: capability }),
  });
  const tx = transaction(db);
  /** The same two steps ResearchGovernanceService.decide runs before its insert. */
  const resolve = async (tenantId, c) => {
    const staffId = await requireGovernanceSubject(tx, tenantId, c);
    return governanceResource(tx, tenantId, actor, c, staffId);
  };
  const insert = (n, action, resource) =>
    db.query(
      `INSERT INTO research_governance_decisions (id,tenant_id,organization_id,subject_user_id,actor_id,
        approver_grant_id,action,project_id,capability,resource_id,supersedes_id,reason,evidence,
        provenance,valid_from,valid_to,intent_id,request_content)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,'Institution decision','Recorded review',
        'Synthetic register item 1','2026-12-24','2027-01-23',$11,'synthetic request')`,
      [id(n), tenant, school, holder, actor, grant, action,
        action === 'end' ? project : null,
        action === 'end' ? null : 'research.ethics.approve', resource, id(n + 100)],
    );

  for (const action of ['end', 'revoke']) {
    for (const [label, tenantId, organizationId] of [
      ['another tenant', otherTenant, school],
      ['another tenant, its own school', otherTenant, otherTenantSchool],
      ['another school', tenant, otherSchool],
    ]) {
      await assert.rejects(resolve(tenantId, command(action, organizationId)), (error) =>
        ['RESEARCH_GOVERNANCE_BASE_CONFLICT', 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND'].includes(error.response?.code));
      console.log(`PASS: ${action} refused by the helper predicates for ${label}`);
    }
  }
  const snapshot = async () =>
    JSON.stringify([
      (await db.query('SELECT * FROM research_panel_members')).rows,
      (await db.query('SELECT * FROM research_capability_grants')).rows,
    ]);
  const before = await snapshot();
  for (const [n, action, resource] of [[40, 'end', panel], [41, 'revoke', capability]]) {
    assert.equal(await resolve(tenant, command(action)), resource);
    console.log(`PASS: ${action} resolves the out-of-ledger row for a holder who has left`);
    await insert(n, action, resource);
    console.log(`PASS: direct ${action} accepted by the database for the out-of-ledger row`);
    await assert.rejects(resolve(tenant, command(action)), (error) =>
      error.response?.code === 'RESEARCH_GOVERNANCE_BASE_CONFLICT');
    await assert.rejects(insert(n + 10, action, resource), /one_direct_ending_idx/);
    console.log(`PASS: a second direct ${action} is refused by the helper and by the database`);
  }
  assert.equal(await snapshot(), before);
  console.log('PASS: no panel or capability grant row was rewritten');
  await assert.rejects(
    db.query(`INSERT INTO research_governance_decisions (tenant_id,organization_id,subject_user_id,actor_id,
      approver_grant_id,action,capability,resource_id,supersedes_id,reason,evidence,provenance,valid_from,
      valid_to,intent_id,request_content)
      VALUES ('${tenant}','${school}','${holder}','${actor}','${grant}','issue','research.ethics.approve',
      '${id(62)}','${id(40)}','r','e','p','2026-12-24','2027-01-23','${id(163)}','x')`),
    /base_check/,
  );
  console.log('PASS: a new decision still names no base');
  await assert.rejects(db.exec("UPDATE research_governance_decisions SET reason='changed'"), /RESEARCH_GOVERNANCE_APPEND_ONLY/);
  console.log('PASS: the ledger stays append-only');
} finally {
  await db.close();
}
