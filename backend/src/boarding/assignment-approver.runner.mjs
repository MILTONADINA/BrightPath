// Host-only persistence probe: whole migration chain, real Prisma, the real
// nomination issuer and the real assignment modules with the bound adapter.
// Not proof of inter-connection PostgreSQL lock contention (one connection).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const backend = resolve(import.meta.dirname, '../..');
const [replayModule, migrations] = process.argv.slice(2);
assert.ok(
  replayModule && migrations,
  'explicit replay module and migrations required',
);
const { replayChain } = await import(pathToFileURL(replayModule).href);
const { db, files, failures } = await replayChain(migrations);
assert.deepEqual(failures, []);
console.log(
  `PASS whole-chain replay: ${files.length} migrations, zero failures`,
);
const viaPrisma = createRequire(require.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
require('ts-node').register({
  transpileOnly: true,
  project: resolve(backend, 'tsconfig.json'),
});
const source = (name) => require(resolve(backend, 'src', name));
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Test } = require('@nestjs/testing');
const { ContextIdFactory } = require('@nestjs/core');
const { Logger } = require('@nestjs/common');
Logger.overrideLogger(false);
const { ApproverGrantsService } = source(
  'approver-grants/approver-grants.service.ts',
);
const { PrismaService } = source('prisma/prisma.service.ts');
const {
  BoardingAssignmentsModule,
} = require('./boarding-assignments.module.ts');
const { HrStaffAssignmentsModule } = source(
  'staff/hr-staff-assignments.module.ts',
);
const {
  BoardingWelfareAssignmentsService,
} = require('./boarding-welfare-assignments.service.ts');
const {
  BoardingPlacementAssignmentsService,
} = require('./boarding-placement-assignments.service.ts');
const { HrStaffAssignmentsService } = source(
  'staff/hr-staff-assignments.service.ts',
);
const { AssignmentHistoryService } = require('./assignment-history.service.ts');
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: `postgresql://postgres@127.0.0.1:${port}/postgres`,
  }),
});
const ref = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = ref(1);
const school = ref(2);
const sibling = ref(3);
const issuer = ref(4);
const named = ref(5);
const unnamed = ref(6);
// Hex letters, so that the subject's id has a second spelling.
const subject = 'abcdef12-0000-4000-8000-000000000007';
const siblingSubject = ref(8);
const at = (id, organization) => ({
  school: organization,
  dorm: ref(id),
  staff: ref(id + 1),
});
const home = at(20, school);
const away = at(30, sibling);
let app;
try {
  await db.query(
    'INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,$2,$3,$4,$5)',
    [tenant, 'Assignment proof', 'school', 'assignment-proof', 'KE'],
  );
  for (const id of [school, sibling]) {
    await db.transaction(async (tx) => {
      await tx.query(
        'INSERT INTO public.organizations(id,tenant_id,name,type,is_active) VALUES ($1,$2,$3,$4,true)',
        [id, tenant, `School ${id.slice(-1)}`, 'school'],
      );
      await tx.query(
        'INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,$3)',
        [tenant, id, `School ${id.slice(-1)}`],
      );
    });
  }
  const people = [issuer, named, unnamed, subject, siblingSubject];
  for (const id of people) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
    await db.query(
      'INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5)',
      [id, tenant, `${id}@example.invalid`, 'Synthetic', 'Proof'],
    );
    const organization = id === siblingSubject ? sibling : school;
    await db.query(
      'INSERT INTO public.profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING',
      [id, tenant, organization],
    );
    // Membership as an invited staff member holds it: a school role grant and
    // no role label.
    await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        organization_id: organization,
        principal_id: id,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        role: 'teacher',
        granted_by: id === issuer ? unnamed : issuer,
        operations: ['BP-ATTENDANCE-MARK-001'],
        effective_from: new Date('2000-01-01Z'),
        mfa_condition: 'NONE',
        intent_id: crypto.randomUUID(),
        request_digest: 'test-membership',
        grant_key: `test-teacher-${id}`,
      },
    });
  }
  for (const [place, user] of [
    [home, subject],
    [away, siblingSubject],
  ]) {
    await db.query(
      `INSERT INTO public.staff
       (id, tenant_id, organization_id, user_id, staff_number, employee_type, designation, gender, phone, hire_date)
       VALUES ($1, $2, $3, $4, $5, 'teacher', 'Proof duty', 'other', '0000000000', '2026-01-01')`,
      [place.staff, tenant, place.school, user, `S-${place.staff.slice(-2)}`],
    );
    await db.query(
      `INSERT INTO public.dormitories (id, tenant_id, organization_id, name, capacity)
       VALUES ($1, $2, $3, 'Proof dormitory', 1)`,
      [place.dorm, tenant, place.school],
    );
  }
  const employment = ref(40);
  const department = ref(41);
  await db.query(
    `INSERT INTO public.hr_employments
     (id, tenant_id, organization_id, staff_id, status, effective_from, current_version, intent_id, created_by)
     VALUES ($1, $2, $3, $4, 'active', '2026-01-01', 1, $5, $6)`,
    [employment, tenant, school, home.staff, ref(42), issuer],
  );
  await db.query(
    `INSERT INTO public.departments (id, tenant_id, organization_id, school_id, name, is_active)
     VALUES ($1, $2, $3, $3, 'Proof department', true)`,
    [department, tenant, school],
  );
  await db.query(
    `INSERT INTO public.staff_departments (tenant_id, staff_id, department_id, joined_at)
     VALUES ($1, $2, $3, '2026-01-01')`,
    [tenant, home.staff, department],
  );
  await prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      principal_id: issuer,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: 'school_administrator',
      granted_by: unnamed,
      operations: ['BP-GRANT-ISSUE-001'],
      effective_from: new Date('2000-01-01Z'),
      mfa_condition: 'NONE',
      intent_id: issuer,
      request_digest: 'test-digest-1',
      grant_key: 'test-key-issuer',
    },
  });
  const nominations = new ApproverGrantsService(prisma);
  const actor = {
    tenantId: tenant,
    principalId: issuer,
    mfaVerified: true,
    impersonated: false,
  };
  const nominationAt = new Date(Date.now() + 5000);
  const listed = [
    'boarding.welfare_assignments',
    'boarding.placement_assignments',
    'employment.assignments',
  ];
  const grants = [];
  for (const [index, family] of listed.entries()) {
    grants.push(
      await nominations.issue(actor, {
        organizationId: school,
        personId: named,
        family,
        intentId: ref(50 + index),
        reason: 'School names an assignment approver',
        effectiveFrom: nominationAt,
        effectiveTo: new Date('2099-02-01Z'),
      }),
    );
  }
  // The assigned person is a named approver too: only the self rule stops them.
  for (const [index, family] of listed.entries()) {
    await nominations.issue(actor, {
      organizationId: school,
      personId: subject,
      family,
      intentId: ref(70 + index),
      reason: 'School names an assignment approver',
      effectiveFrom: nominationAt,
      effectiveTo: new Date('2099-02-01Z'),
    });
  }
  console.log('PASS nominations: three assignment families issued');
  await sleep(Math.max(0, nominationAt.getTime() - Date.now()) + 1000);

  const module = await Test.createTestingModule({
    imports: [BoardingAssignmentsModule, HrStaffAssignmentsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  app = module;
  const contextId = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: tenant } }, contextId);
  const resolved = (service) =>
    module.resolve(service, contextId, { strict: false });
  const welfare = await resolved(BoardingWelfareAssignmentsService);
  const placement = await resolved(BoardingPlacementAssignmentsService);
  const hr = await resolved(HrStaffAssignmentsService);
  const history = await resolved(AssignmentHistoryService);
  const context = (actorId, organization = school) => ({
    tenantId: tenant,
    schoolId: organization,
    actorId,
    scope: { tenantWide: false, organizationIds: [school, sibling] },
  });
  let intent = 100;
  const base = () => ({
    action: 'ISSUE',
    prior_id: null,
    intent_id: ref(++intent),
    reason: 'School recorded duty',
    evidence_ref: 'paper-1',
    evidence_provenance: 'School recorded nomination',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
  const bed = (place, user, capability) => ({
    ...base(),
    dormitory_id: place.dorm,
    staff_user_id: user,
    capability,
  });
  const kinds = [
    {
      name: 'welfare',
      table: 'boarding_welfare_assignments',
      family: 'boarding.welfare.assignments',
      decide: (by, organization, place, user, changes = {}) =>
        welfare.append(context(by, organization), {
          ...bed(place, user, 'WELFARE_READ'),
          ...changes,
        }),
    },
    {
      name: 'placement',
      table: 'boarding_placement_assignments',
      family: 'boarding.placement.assignments',
      decide: (by, organization, place, user, changes = {}) =>
        placement.append(context(by, organization), {
          ...bed(place, user, 'BOARDING_PLACE'),
          ...changes,
        }),
    },
    {
      name: 'hr',
      table: 'hr_staff_assignments',
      family: 'employment.assignments',
      decide: (by, organization) =>
        hr.append(context(by, organization), {
          ...base(),
          employment_id: employment,
          kind: 'department',
          target_id: department,
        }),
    },
  ];
  const spellings = [
    subject.toUpperCase(),
    'AbCdEf12-0000-4000-8000-000000000007',
  ];
  const count = async (table) =>
    (await db.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0]
      .n;
  const refusal = (code) => (error) => {
    // Anything that is not an application refusal is shown as it is.
    if (typeof error.getResponse !== 'function') throw error;
    return error.getResponse().code === code;
  };
  const notNamed = refusal('ASSIGNMENT_NAMED_APPROVER_REQUIRED');
  for (const kind of kinds) {
    await assert.rejects(
      kind.decide(subject, school, home, subject),
      refusal('ASSIGNMENT_SELF_APPROVAL_REFUSED'),
    );
    await assert.rejects(kind.decide(unnamed, school, home, subject), notNamed);
    assert.equal(await count(kind.table), 0);
    const row = await kind.decide(named, school, home, subject);
    assert.equal(row.organization_id, school);
    assert.equal(await count(kind.table), 1);
    const page = await history.list(context(named), kind.family, { limit: 25 });
    assert.equal(page.data.length, 1);
    await assert.rejects(
      history.list(context(named, sibling), kind.family, { limit: 25 }),
      notNamed,
    );
    if (kind.name !== 'hr')
      await assert.rejects(
        kind.decide(named, sibling, away, siblingSubject),
        notNamed,
      );
    assert.equal(await count(kind.table), 1);
    console.log(
      `PASS ${kind.name}: named decides and reads; subject, unnamed and another school refused`,
    );
    if (kind.name === 'hr') continue;
    // The database matches any spelling of a uuid; the self rule must too.
    // Revoke first: an ending row has no database check behind the rule.
    for (const spelling of spellings) {
      await assert.rejects(
        kind.decide(subject, school, home, spelling, {
          action: 'REVOKE',
          prior_id: row.id,
          effective_from: new Date('2026-06-01T00:00:00Z'),
        }),
        refusal('ASSIGNMENT_SELF_APPROVAL_REFUSED'),
      );
      await assert.rejects(
        kind.decide(subject, school, home, spelling),
        refusal('ASSIGNMENT_SELF_APPROVAL_REFUSED'),
      );
    }
    assert.equal(await count(kind.table), 1);
    assert.equal(await count(`${kind.table.slice(0, -1)}_endings`), 0);
    console.log(
      `PASS ${kind.name}: the assigned person cannot approve or revoke under another spelling`,
    );
  }
  for (const [index, kind] of kinds.entries()) {
    await nominations.revoke(actor, {
      organizationId: school,
      family: listed[index],
      grantId: grants[index].id,
      intentId: ref(60 + index),
      reason: 'Appointment ended',
    });
    await assert.rejects(kind.decide(named, school, home, subject), notNamed);
    assert.equal(await count(kind.table), 1);
  }
  console.log(
    'PASS revocation: each withdrawn nomination refuses, no row added',
  );
  console.log('ASSIGNMENT APPROVER RESULT: PASS');
} finally {
  if (app) await app.close();
  await prisma.$disconnect();
  await server.stop();
  await db.close();
}
