// Host-only persistence probe. External repository inputs are explicit arguments;
// ordinary backend specs never read outside their canonical backend mount.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const backend = resolve(import.meta.dirname, '../../..');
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
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const {
  UniversityPolicyLifecycleService,
} = require('./policy-lifecycle.service.ts');
const { currentPublishedPolicy } = require('./policy-read.helper.ts');
const { NamedApproverService } = require('../../approver-grants/named-approver.service.ts');
const { ApproverGrantsService } = require('../../approver-grants/approver-grants.service.ts');
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: `postgresql://postgres@127.0.0.1:${port}/postgres`,
  }),
});
const tenant = '10000000-0000-4000-8000-000000000001';
const school = '10000000-0000-4000-8000-000000000002';
const editor = '10000000-0000-4000-8000-000000000003';
const publisher = '10000000-0000-4000-8000-000000000004';
const issuer = '10000000-0000-4000-8000-000000000005';
const families = {
  workload: { max_courses: 3, max_credit_hundredths: 900 },
  section: { mode: 'learner_choice' },
  browse: { categories: ['chosen-category'] },
  waitlist: { offer_expiry_hours: 7 },
  registration: { load_limits: { credit: 700 }, accommodation_authority: null },
  late_transition: {
    transition_kinds: ['drop'],
    academic_notation: null,
    notice_decision_required: true,
    refund_decision_required: false,
  },
};
try {
  await db.query(
    'INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,$2,$3,$4,$5)',
    [tenant, 'Policy proof', 'school', 'policy-proof', 'KE'],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      'INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)',
      [school, tenant, 'Policy proof', 'school'],
    );
    await tx.query(
      'INSERT INTO public.schools(tenant_id,organization_id,name) VALUES ($1,$2,$3)',
      [tenant, school, 'Policy proof'],
    );
  });
  for (const id of [editor, publisher, issuer]) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
    await db.query(
      'INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$5)',
      [id, tenant, `${id}@example.invalid`, 'Policy', 'Reviewer'],
    );
    await db.query(
      'INSERT INTO public.profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING',
      [id, tenant, school],
    );
  }
  // The programme record a key names (owner, 12-22).
  await db.query(
    'INSERT INTO public.faculties (id,tenant_id,organization_id,faculty_name,faculty_code) VALUES ($1,$2,$3,$4,$5)',
    ['10000000-0000-4000-8000-000000000007', tenant, school, 'f', 'F1'],
  );
  await db.query(
    'INSERT INTO public.academic_departments (id,tenant_id,faculty_id,name,code) VALUES ($1,$2,$3,$4,$5)',
    ['10000000-0000-4000-8000-000000000008', tenant, '10000000-0000-4000-8000-000000000007', 'd', 'D1'],
  );
  await db.query(
    'INSERT INTO public.academic_programs (id,tenant_id,department_id,name,code,program_type,duration_years,total_credits) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    ['10000000-0000-4000-8000-000000000006', tenant, '10000000-0000-4000-8000-000000000008', 'p', 'P1', 'degree', 3, 360],
  );
  await prisma.tertiary_programme_versions.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      programme_key: 'programme-a',
      academic_program_id: '10000000-0000-4000-8000-000000000006',
      version: 1,
      effective_from: new Date('2099-01-01Z'),
      intent_id: 'programme-1',
      actor_id: editor,
    },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenant, organization_id: school, principal_id: issuer,
      scope_kind: 'SCHOOL', status: 'ACTIVE', role: 'school_administrator',
      granted_by: editor, operations: ['BP-GRANT-ISSUE-001'],
      effective_from: new Date('2000-01-01Z'), mfa_condition: 'NONE',
      intent_id: issuer, request_digest: 'test-digest-1', grant_key: 'test-key-issuer',
    },
  });
  const nominations = new ApproverGrantsService(prisma);
  // The issuer refuses a start earlier than the database time after its lock.
  const nominationAt = new Date(Date.now() + 5000);
  let nomination = 0;
  for (const principal of [editor, publisher]) {
    await prisma.user_roles.create({ data: {
      tenant_id: tenant, organization_id: school, user_id: principal, role: 'teacher',
    } });
    for (const family of Object.keys(families)) {
      await nominations.issue(
        { tenantId: tenant, principalId: issuer, mfaVerified: true, impersonated: false },
        { organizationId: school, personId: principal, family: `tertiary.policy.${family}`,
          intentId: `20000000-0000-4000-8000-${String(++nomination).padStart(12, '0')}`,
          reason: 'School names an independent policy approver',
          effectiveFrom: nominationAt, effectiveTo: new Date('2099-02-01Z'),
        },
      );
    }
  }
  // Publication is decided on the database clock: wait until the window opens.
  await new Promise((done) =>
    setTimeout(done, Math.max(0, nominationAt.getTime() - Date.now()) + 250),
  );
  assert.equal(await prisma.access_grants.count({ where: { tenant_id: tenant, organization_id: school, role: null } }), 12);
  assert.equal(await prisma.access_grant_events.count({ where: { tenant_id: tenant, organization_id: school, kind: 'ISSUED' } }), 12);
  console.log('PASS approver handoff: 12 real issuer nominations with finite windows and reasoned append-only events');
  const actor = (id) => ({
    tenantId: tenant,
    organizationId: school,
    userId: id,
    secondFactorVerified: true,
    impersonated: false,
  });
  const service = new UniversityPolicyLifecycleService(
    prisma,
    new NamedApproverService(prisma, { user: { tenant_id: tenant } }),
  );
  for (const [family, values] of Object.entries(families)) {
    const programme = ['section', 'browse', 'waitlist'].includes(family)
      ? 'programme-a'
      : '';
    const input = {
      organization_id: school,
      family,
      programme_key: programme,
      base_id: null,
      intent_id: `draft-${family}`,
      reason: 'Institution minutes',
      evidence: ['minutes-1'],
      effective_from: new Date('2099-01-01Z'),
      effective_to: new Date('2099-02-01Z'),
      values,
    };
    const d = await service.draft(actor(editor), input);
    const decision = {
      organization_id: school,
      family,
      programme_key: programme,
      base_id: null,
      draft_id: d.fact.id,
      intent_id: `publish-${family}`,
      reason: 'Independent review',
      evidence: ['review-1'],
    };
    await assert.rejects(service.publish(actor(editor), decision));
    const p = await service.publish(actor(publisher), decision);
    assert.equal(
      (await service.publish(actor(publisher), decision)).fact.id,
      p.fact.id,
    );
    const scope = {
      tenant_id: tenant,
      organization_id: school,
      family,
      programme_key: programme,
    };
    assert.equal(
      (await currentPublishedPolicy(prisma, scope, new Date('2099-01-01Z'))).id,
      p.fact.id,
    );
    const table =
      family === 'workload'
        ? 'tertiary_workload_rule_versions'
        : `tertiary_${family}_policies`;
    const projection = await prisma[table].findFirst({
      where: {
        tenant_id: tenant,
        organization_id: school,
        version: p.fact.revision,
      },
    });
    assert.ok(projection);
    for (const [field, value] of Object.entries(values))
      assert.deepEqual(projection[field], value);
    await assert.rejects(
      db.query(
        'UPDATE public.tertiary_policy_facts SET reason=$1 WHERE id=$2',
        ['changed', p.fact.id],
      ),
      /TERTIARY_POLICY_APPEND_ONLY/,
    );
    await assert.rejects(
      db.query('DELETE FROM public.tertiary_policy_facts WHERE id=$1', [
        p.fact.id,
      ]),
      /TERTIARY_POLICY_APPEND_ONLY/,
    );
    console.log(
      `PASS ${family}: real draft -> independent publication -> exact projection -> response-loss replay; immutable history`,
    );
  }
  await assert.rejects(
    db.exec('TRUNCATE public.tertiary_policy_facts CASCADE'),
    /TERTIARY_POLICY_APPEND_ONLY/,
  );
  await db.exec('SET ROLE authenticated');
  await assert.rejects(
    db.query('SELECT * FROM public.tertiary_policy_facts'),
    /permission denied/,
  );
  await db.exec('RESET ROLE');
  assert.equal(await prisma.tertiary_policy_facts.count(), 12);
  assert.equal(
    await prisma.audit_facts.count({ where: { tenant_id: tenant } }),
    12,
  );
  console.log(
    'PASS persistence: 12 immutable lifecycle facts and 12 atomic audit facts; authenticated access refused',
  );
} finally {
  await prisma.$disconnect();
  await server.stop();
  await db.close();
}
