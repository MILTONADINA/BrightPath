// Executed separately from backend-only Jest: explicit repository path, no environment file.
// AS-FS4 on the replayed migration chain: the back-fill over seeded existing
// schools, run twice, then the production sign-up issuer under its triggers.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const root = process.env.BP_SIGNUP_REPO_ROOT;
assert(root, 'BP_SIGNUP_REPO_ROOT must name the checkout explicitly');
require('ts-node').register({
  transpileOnly: true,
  project: join(root, 'backend/tsconfig.json'),
});
const { SchoolSignupService } = require('./school-signup.service.ts');
const {
  SchoolSignupPracticeGuard,
} = require('./school-signup-practice.guard.ts');
const {
  PolicySignupFounderIssuer,
} = require('./school-signup-policy-issuer.helper.ts');
const {
  prismaSchoolSignupStore,
  providerSignupIdentity,
} = require('../domain-persistence/tenant-provisioning-self-store.helper.ts');

const MIGRATION = '20261230012400_founder_setup_grants.sql';
const SETUP = [
  'BP-ACADEMIC-CALENDAR-001',
  'BP-ACADEMIC-COHORT-001',
  'BP-ACADEMIC-LEVEL-001',
  'BP-INVITATION-ISSUE-001',
];

async function main() {
  const { replayChain } = await import(
    pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
  );
  const migrations = join(root, 'supabase/migrations');
  const replay = await replayChain(migrations, {
    upTo: '20261230012300_platform_billing_school_chains.sql',
  });
  let db = replay.db;
  const baseline = readFileSync(
    join(root, 'scripts/pglite-whole-chain-replay-baseline.json'),
    'utf8',
  );
  for (const failure of replay.failures)
    assert(
      baseline.includes(failure.file),
      `unbaselined migration failure: ${failure.file}`,
    );
  const rows = async (sql, values = []) => (await db.query(sql, values)).rows;
  await db.exec("SET app.tenant_bind_reason = 'tenant_onboarding'");

  async function person() {
    const id = randomUUID();
    await db.query(
      'INSERT INTO auth.users (id,email,email_confirmed_at) VALUES ($1,$2,now())',
      [id, `${id}@example.test`],
    );
    await db.query(
      'INSERT INTO public.profiles (id,email,full_name) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING',
      [id, `${id}@example.test`, 'Synthetic Person'],
    );
    return id;
  }
  /** An existing school with `admins` live administrator role grants. */
  async function school(admins, type = 'school') {
    const tenant = randomUUID();
    const organization = randomUUID();
    await db.exec('BEGIN');
    await db.query(
      `INSERT INTO public.tenants(id,name,type,slug,country_code,currency,status,subscription_status)
       VALUES ($1::uuid,'Existing','school',$1::uuid::text,'KE','KES','active','active')`,
      [tenant],
    );
    await db.query(
      `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Existing',$3)`,
      [organization, tenant, type],
    );
    if (type === 'school')
      await db.query(
        `INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'Existing')`,
        [randomUUID(), tenant, organization],
      );
    await db.exec('COMMIT');
    const people = [];
    for (let i = 0; i < admins; i += 1) {
      const id = await person();
      await db.query('UPDATE public.profiles SET tenant_id=$1 WHERE id=$2', [
        tenant,
        id,
      ]);
      const [grant] = await rows(
        `INSERT INTO public.access_grants(tenant_id,organization_id,principal_id,scope_kind,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
         VALUES ($1,$2,$3,'SCHOOL','school_administrator',ARRAY['BP-SESSION-REVOKE-001'],now()-interval '1 day','ACTIVE',$4,$5,$6,$6) RETURNING id`,
        [tenant, organization, id, randomUUID(), randomUUID(), 'b'.repeat(64)],
      );
      people.push({ id, grant: grant.id });
    }
    return { tenant, organization, people };
  }
  async function revoke(school, grantId) {
    await db.query(
      `INSERT INTO public.access_grant_revocations(tenant_id,organization_id,grant_id,revoked_by,revoked_at,reason,intent_id,request_digest)
       VALUES ($1,$2,$3,$4,now(),'left',$5,$6)`,
      [
        school.tenant,
        school.organization,
        grantId,
        randomUUID(),
        randomUUID(),
        'c'.repeat(64),
      ],
    );
  }
  async function namedOf(school) {
    const found = await rows(
      `SELECT principal_id, operations[1] AS id FROM public.access_grants
       WHERE tenant_id=$1 AND role IS NULL ORDER BY 2`,
      [school.tenant],
    );
    return found;
  }

  const sole = await school(1);
  const two = await school(2);
  const gone = await school(1);
  await revoke(gone, gone.people[0].grant);
  const handedOver = await school(2);
  await revoke(handedOver, handedOver.people[0].grant);
  const group = await school(1, 'group');
  // A withdrawn named grant is not issued again; the other three are.
  const withdrawn = await school(1);
  const [old] = await rows(
    `INSERT INTO public.access_grants(tenant_id,organization_id,principal_id,scope_kind,operations,effective_from,effective_to,status,granted_by,intent_id,request_digest,grant_key)
     VALUES ($1,$2,$3,'SCHOOL',ARRAY['BP-ACADEMIC-LEVEL-001'],now()-interval '1 day',now()+interval '1 day','ACTIVE',$4,$5,$6,$6) RETURNING id`,
    [
      withdrawn.tenant,
      withdrawn.organization,
      withdrawn.people[0].id,
      randomUUID(),
      randomUUID(),
      'd'.repeat(64),
    ],
  );
  await revoke(withdrawn, old.id);

  const untouched = () =>
    rows(
      `SELECT to_jsonb(g)::text AS row FROM public.access_grants g WHERE role IS NOT NULL ORDER BY id`,
    );
  const before = await untouched();
  const sql = readFileSync(join(migrations, MIGRATION), 'utf8');
  await db.exec(sql);
  const total = async () =>
    (
      await rows(
        'SELECT (SELECT count(*) FROM public.access_grants)::int AS grants, (SELECT count(*) FROM public.access_grant_events)::int AS events',
      )
    )[0];
  const once = await total();
  await db.exec(sql);
  assert.deepEqual(await total(), once, 'second run grants nothing');
  assert.deepEqual(await untouched(), before, 'no existing row changes');

  assert.deepEqual(
    await namedOf(sole),
    SETUP.map((id) => ({ principal_id: sole.people[0].id, id })),
  );
  assert.deepEqual(
    await namedOf(handedOver),
    SETUP.map((id) => ({ principal_id: handedOver.people[1].id, id })),
  );
  for (const none of [two, gone, group])
    assert.deepEqual(await namedOf(none), []);
  assert.equal((await namedOf(withdrawn)).length, 4);
  assert.equal(once.events, 11, 'one issue event for each back-filled grant');
  const [event] = await rows(
    `SELECT g.granted_by = p.id AS by_service, e.actor_id = p.id AS actor_service, e.reason
     FROM public.access_grants g JOIN public.access_grant_events e ON e.grant_id = g.id
     CROSS JOIN public.school_signup_policy_versions p WHERE g.tenant_id=$1 LIMIT 1`,
    [sole.tenant],
  );
  assert.deepEqual(event, {
    by_service: true,
    actor_service: true,
    reason: 'founder-setup:backfill:20261230012400',
  });
  console.log(
    'PASS backfill: sole administrator only, run twice grants once, no existing row changed',
  );

  // The guard is on again: the service issues no named grant outside a sign-up.
  const [{ id: issuer }] = await rows(
    'SELECT id FROM public.school_signup_policy_versions',
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.access_grants(tenant_id,organization_id,principal_id,scope_kind,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
       VALUES ($1,$2,$3,'SCHOOL',ARRAY['BP-ACADEMIC-LEVEL-001'],now(),'ACTIVE',$4,$5,$6,$6)`,
      [
        two.tenant,
        two.organization,
        two.people[0].id,
        issuer,
        randomUUID(),
        'e'.repeat(64),
      ],
    ),
    /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/,
  );
  console.log(
    'PASS guard: a policy-issued named grant outside a sign-up is refused',
  );

  // The production issuer, under the founder triggers, at COMMIT.
  for (const later of replay.files.length
    ? require('node:fs')
        .readdirSync(migrations)
        .filter((f) => /^\d{14}_.*\.sql$/.test(f) && f > MIGRATION)
        .sort()
    : [])
    await db.exec(readFileSync(join(migrations, later), 'utf8'));
  const founder = await person();
  await db.query(
    `INSERT INTO public.self_signup_registrations(id,email,subject_id,state,policy_version,expires_at,challenge_id,code_digest,code_expires_at,issued_at,verified_at)
     VALUES ($1,$2,$3,'confirmed','practice-v1',now()+interval '1 day',$4,$5,now()+interval '1 hour',now(),now())`,
    [
      randomUUID(),
      `${founder}@example.test`,
      founder,
      randomUUID(),
      'f'.repeat(64),
    ],
  );
  const [{ id: country }] = await rows(
    'SELECT id FROM public.country_presets ORDER BY id LIMIT 1',
  );
  const parts = (text, args) =>
    Array.isArray(text)
      ? [
          text
            .map((part, i) => part + (i < args.length ? `$${i + 1}` : ''))
            .join(''),
          args,
        ]
      : [text.text, text.values];
  const create =
    (table) =>
    async ({ data, select }) => {
      const fields = Object.keys(data);
      const result = await db.query(
        `INSERT INTO public.${table} (${fields.map((f) => `"${f}"`).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING ${select ? Object.keys(select).join(',') : '*'}`,
        Object.values(data),
      );
      return result.rows[0];
    };
  const tx = {
    $queryRaw: async (text, ...args) => rows(...parts(text, args)),
    $executeRaw: async (text, ...args) =>
      (await db.query(...parts(text, args))).affectedRows,
    country_presets: {
      findUnique: async ({ where }) =>
        (
          await rows(
            'SELECT id,currency,timezone FROM country_presets WHERE id=$1',
            [where.id],
          )
        )[0] ?? null,
    },
    tenants: { create: create('tenants') },
    organizations: { create: create('organizations') },
    schools: { create: create('schools') },
    access_grants: { create: create('access_grants') },
    access_grant_events: { create: create('access_grant_events') },
    audit_logs: { create: create('audit_logs') },
    profiles: {
      updateMany: async ({ where, data }) => ({
        count: (
          await db.query(
            'UPDATE profiles SET tenant_id=$1,school_id=$2,organization_id=$3 WHERE id=$4 AND tenant_id IS NULL',
            [data.tenant_id, data.school_id, data.organization_id, where.id],
          )
        ).affectedRows,
      }),
      findFirst: async ({ where }) =>
        (
          await rows(
            'SELECT email,full_name,phone FROM profiles WHERE id=$1 AND tenant_id=$2',
            [where.id, where.tenant_id],
          )
        )[0] ?? null,
    },
    public_users: {
      findFirst: async ({ where }) =>
        (
          await rows(
            'SELECT id FROM public.users WHERE id=$1 AND tenant_id=$2',
            [where.id, where.tenant_id],
          )
        )[0] ?? null,
      createMany: async ({ data }) => ({
        count: (
          await db.query(
            'INSERT INTO public.users (id,tenant_id,email,phone,first_name,last_name) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
            [
              data.id,
              data.tenant_id,
              data.email,
              data.phone,
              data.first_name,
              data.last_name,
            ],
          )
        ).affectedRows,
      }),
    },
  };
  const prisma = {
    $transaction: (work) => {
      const parent = db;
      return parent.transaction(async (connection) => {
        db = connection;
        try {
          return await work(tx);
        } finally {
          db = parent;
        }
      });
    },
  };
  const service = new SchoolSignupService(
    prismaSchoolSignupStore(prisma, new PolicySignupFounderIssuer()),
    providerSignupIdentity,
    {
      open: async () => ({
        startsAt: new Date('2026-12-22T12:00:00Z'),
        endsAt: new Date('2027-01-21T12:00:00Z'),
      }),
    },
    new SchoolSignupPracticeGuard(() => ({
      kind: 'PRACTICE',
      candidateEnabled: true,
    })),
  );
  const opened = await service.create(founder, 'idem-0001', {
    name: 'One Person School',
    country_code: country,
    institution_type: 'PRIMARY',
    topology: 'standalone',
    expected_student_count: 40,
  });
  assert.deepEqual(
    await namedOf({ tenant: opened.tenantId }),
    SETUP.map((id) => ({ principal_id: founder, id })),
  );
  console.log(
    'PASS signup: the policy issuer writes the founder role grant and four named set-up grants under the database guard',
  );
  await db.close();
}
main().catch((error) => {
  // Database exceptions can carry bound query parameters. Never print those.
  console.error(error instanceof Error ? error.message : 'proof failed');
  process.exitCode = 1;
});
