// Executed separately from backend-only Jest: explicit repository path, no environment file.
const assert = require('node:assert/strict');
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
  prismaSchoolSignupStore,
  providerSignupIdentity,
} = require('../domain-persistence/tenant-provisioning-self-store.helper.ts');

const ids = {
  a: '10000000-0000-4000-8000-000000000001',
  b: '10000000-0000-4000-8000-000000000002',
  c: '10000000-0000-4000-8000-000000000003',
};
function sqlParts(sql, args) {
  if (Array.isArray(sql))
    return {
      text: sql
        .map((part, i) => part + (i < args.length ? `$${i + 1}` : ''))
        .join(''),
      values: args,
    };
  return { text: sql.text, values: sql.values };
}
async function main() {
  const { replayChain } = await import(
    pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
  );
  const replay = await replayChain(join(root, 'supabase/migrations'));
  let db = replay.db;
  try {
    assert(
      !replay.failures.some((f) => f.file.startsWith('202612232214')),
      'new migration must replay',
    );
    console.log(
      `REPLAY files=${replay.files.length} substrate_failures=${replay.failures.length} new_migration_failures=0`,
    );
    // Failures are repository-owned PGlite substrate debt, never silently ignored.
    const { readFileSync } = require('node:fs');
    const baseline = JSON.parse(
      readFileSync(
        join(root, 'scripts/pglite-whole-chain-replay-baseline.json'),
        'utf8',
      ),
    );
    const baselineText = JSON.stringify(baseline);
    for (const failure of replay.failures)
      assert(
        baselineText.includes(failure.file),
        `unbaselined migration failure: ${failure.file}: ${failure.error}`,
      );
    for (const id of Object.values(ids)) {
      await db.query(
        'INSERT INTO auth.users (id,email,email_confirmed_at) VALUES ($1,$2,now())',
        [id, `${id.slice(-1)}@example.test`],
      );
      await db.query(
        'INSERT INTO public.profiles (id,email,full_name) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET email=EXCLUDED.email',
        [id, `${id.slice(-1)}@example.test`, 'Practice Founder'],
      );
    }
    const preset = await db.query(
      'SELECT id FROM public.country_presets ORDER BY id LIMIT 1',
    );
    assert(preset.rows.length, 'country catalogue must have data');
    const country = preset.rows[0].id;
    let fault = '';
    const query = async (sql, ...args) => {
      const { text, values } = sqlParts(sql, args);
      return (await db.query(text, values)).rows;
    };
    const execute = async (sql, ...args) => {
      const { text, values } = sqlParts(sql, args);
      return (await db.query(text, values)).affectedRows;
    };
    const create =
      (table) =>
      async ({ data, select }) => {
        if (fault === table) throw new Error(`injected:${table}`);
        const fields = Object.keys(data);
        const result = await db.query(
          `INSERT INTO public.${table} (${fields.map((f) => `"${f}"`).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING ${select ? Object.keys(select).join(',') : '*'}`,
          Object.values(data),
        );
        return result.rows[0];
      };
    const tx = {
      $queryRaw: query,
      $executeRaw: execute,
      country_presets: {
        findUnique: async ({ where }) =>
          (
            await db.query(
              'SELECT id,currency,timezone FROM country_presets WHERE id=$1',
              [where.id],
            )
          ).rows[0] ?? null,
      },
      tenants: { create: create('tenants') },
      organizations: { create: create('organizations') },
      schools: { create: create('schools') },
      access_grants: { create: create('access_grants') },
      access_grant_events: { create: create('access_grant_events') },
      audit_logs: { create: create('audit_logs') },
      profiles: {
        updateMany: async ({ where, data }) => {
          if (fault === 'profile_cas') return { count: 0 };
          return {
            count: (
              await db.query(
                'UPDATE profiles SET tenant_id=$1,school_id=$2,organization_id=$3 WHERE id=$4 AND tenant_id IS NULL',
                [
                  data.tenant_id,
                  data.school_id,
                  data.organization_id,
                  where.id,
                ],
              )
            ).affectedRows,
          };
        },
        findFirst: async ({ where }) =>
          (
            await db.query(
              'SELECT email,full_name,phone FROM profiles WHERE id=$1 AND tenant_id=$2',
              [where.id, where.tenant_id],
            )
          ).rows[0] ?? null,
      },
      public_users: {
        findFirst: async ({ where }) =>
          (
            await db.query(
              'SELECT id FROM public.users WHERE id=$1 AND tenant_id=$2',
              [where.id, where.tenant_id],
            )
          ).rows[0] ?? null,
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
    const store = prismaSchoolSignupStore(prisma, {
      authorize: async (connection, scope, founderSubject) => {
        assert.equal(connection, tx);
        assert(scope.tenantId);
        assert.notEqual(founderSubject, ids.c);
        return ids.c;
      },
    });
    const seen = [];
    const trial = {
      open: async (connection, scope) => {
        assert.equal(connection, tx);
        seen.push(scope);
        if (fault === 'trial') throw new Error('injected:trial');
        await connection.$executeRaw`UPDATE public.tenants SET status='trial', subscription_status='trialing' WHERE id=${scope.tenantId}::uuid`;
        return {
          startsAt: new Date('2026-12-22T12:00:00Z'),
          endsAt: new Date('2027-01-21T12:00:00Z'),
        };
      },
    };
    const admission = new SchoolSignupPracticeGuard(() => ({
      kind: 'PRACTICE',
      candidateEnabled: true,
    }));
    const service = new SchoolSignupService(
      store,
      providerSignupIdentity,
      trial,
      admission,
    );
    const input = {
      name: 'Persistence School',
      country_code: country,
      institution_type: 'PRIMARY',
      topology: 'standalone',
      expected_student_count: 80,
    };
    const count = async () =>
      (
        await db.query(
          'SELECT (SELECT count(*) FROM tenants)::int AS tenants,(SELECT count(*) FROM organizations)::int AS organizations,(SELECT count(*) FROM schools)::int AS schools,(SELECT count(*) FROM access_grants)::int AS grants,(SELECT count(*) FROM school_signup_memberships)::int AS memberships,(SELECT count(*) FROM school_signup_commits)::int AS commits,(SELECT count(*) FROM audit_logs)::int AS audits,(SELECT count(*) FROM access_grant_events)::int AS events',
        )
      ).rows[0];
    const before = await count();
    for (const step of [
      'tenants',
      'organizations',
      'schools',
      'profile_cas',
      'access_grants',
      'access_grant_events',
      'audit_logs',
      'trial',
    ]) {
      fault = step;
      await assert.rejects(service.create(ids.a, 'idem-0001', input));
      assert.deepEqual(await count(), before);
      assert.equal(
        (await db.query('SELECT tenant_id FROM profiles WHERE id=$1', [ids.a]))
          .rows[0].tenant_id,
        null,
      );
    }
    fault = '';
    const a = await service.create(ids.a, 'idem-0001', input);
    assert.deepEqual(await service.create(ids.a, 'idem-0001', input), a);
    await assert.rejects(
      service.create(ids.a, 'idem-0001', {
        ...input,
        expected_student_count: 81,
      }),
      /SCHOOL_SIGNUP_INTENT_CHANGED/,
    );
    await assert.rejects(
      service.create(ids.a, 'idem-0002', input),
      /SCHOOL_SIGNUP_DUPLICATE_SCHOOL/,
    );
    await assert.rejects(
      service.create(ids.a, 'idem-0002', { ...input, name: 'Another School' }),
      /SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED/,
    );
    const b = await service.create(ids.b, 'idem-0001', {
      ...input,
      name: ' PERSISTENCE   School ',
      topology: 'group',
    });
    assert.equal(b.duplicateReviewRequired, true);
    assert.notEqual(a.tenantId, b.tenantId);
    assert.notEqual(b.organizationId, b.rootOrganizationId);
    const roots = await db.query(
      'SELECT id,type,parent_organization_id FROM organizations WHERE tenant_id=$1 ORDER BY type',
      [b.tenantId],
    );
    assert.deepEqual(
      roots.rows.map((r) => r.type),
      ['group', 'school'],
    );
    assert.equal(roots.rows[1].parent_organization_id, b.rootOrganizationId);
    for (const [subject, school] of [
      [ids.a, a],
      [ids.b, b],
    ]) {
      const grants = await db.query(
        'SELECT tenant_id,organization_id,principal_id,scope_kind,operations FROM access_grants WHERE principal_id=$1',
        [subject],
      );
      assert.equal(grants.rows.length, 1);
      assert.equal(grants.rows[0].tenant_id, school.tenantId);
      assert.equal(grants.rows[0].organization_id, school.organizationId);
      assert.equal(grants.rows[0].scope_kind, 'SCHOOL');
      assert(!grants.rows[0].operations.includes('*'));
      const tenant = await db.query(
        'SELECT status,subscription_status FROM tenants WHERE id=$1',
        [school.tenantId],
      );
      assert.deepEqual(tenant.rows[0], {
        status: 'trial',
        subscription_status: 'trialing',
      });
    }
    await db.query(
      "INSERT INTO school_signup_operator_decisions (founder_subject,verified_email,idempotency_key,recorded_by,reason,expires_at) VALUES ($1,$2,$3,$4,$5,now()+interval '1 day')",
      [
        ids.a,
        '1@example.test',
        'idem-0002',
        ids.c,
        'Recorded practice exception',
      ],
    );
    const extra = await service.create(ids.a, 'idem-0002', {
      ...input,
      name: 'Approved Additional School',
    });
    assert.notEqual(extra.tenantId, a.tenantId);
    assert.equal(
      (await db.query('SELECT tenant_id FROM profiles WHERE id=$1', [ids.a]))
        .rows[0].tenant_id,
      a.tenantId,
    );
    assert.equal(
      (
        await db.query(
          'SELECT count(*)::int AS n FROM school_signup_memberships WHERE founder_subject=$1',
          [ids.a],
        )
      ).rows[0].n,
      2,
    );
    // A pre-existing school has no signup ledger row: it must still be flagged.
    await store.transaction(async () => {
      const legacyOrganization = await tx.organizations.create({ data: {
        tenant_id: a.tenantId, name: 'Legacy School', type: 'school',
        parent_organization_id: null, is_active: true,
      }, select: { id: true } });
      await tx.schools.create({ data: {
        tenant_id: a.tenantId, organization_id: legacyOrganization.id,
        name: 'ＬＥＧＡＣＹ   School', type: 'PRIMARY',
      }, select: { id: true } });
    });
    assert.equal(await store.transaction((connection) => connection.duplicate('legacy school', country)), true);
    await db.exec('SET ROLE authenticated');
    await assert.rejects(
      db.query('SELECT * FROM public.school_signup_commits'),
      /permission denied/,
    );
    await assert.rejects(
      db.query('INSERT INTO public.school_signup_operator_decisions DEFAULT VALUES'),
      /permission denied/,
    );
    await db.exec('RESET ROLE');
    await assert.rejects(
      db.query(
        'UPDATE school_signup_policy_versions SET max_schools_per_person=2',
      ),
      /retained and immutable/,
    );
    await assert.rejects(
      db.query('DELETE FROM school_signup_commits'),
      /retained and immutable/,
    );
    await assert.rejects(
      db.query('TRUNCATE public.school_signup_memberships CASCADE'),
      /retained and immutable/,
    );
    const rls = await db.query(
      "SELECT count(*)::int AS n FROM pg_class WHERE relname LIKE 'school_signup_%' AND relkind='r' AND relrowsecurity",
    );
    assert.equal(rls.rows[0].n, 5); // includes the founder authorization provenance
    console.log(
      'PASS persistence: real chain writes, eight rollback boundaries, replay, group leaf, recorded decision, scoped grants, immutable policy and RLS',
    );
    assert.equal(seen.at(-1).operatorDecisionId !== null, true);
  } finally {
    await db.close();
  }
}
main().catch((error) => {
  // Database exceptions can carry bound query parameters. Never print those.
  console.error(error instanceof Error ? error.message : 'Persistence proof failed');
  process.exitCode = 1;
});
