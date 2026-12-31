require('ts-node/register/transpile-only');
require('reflect-metadata');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Prisma } = require('@prisma/client');
// stdout carries the one JSON result: a refusal's log line must not join it.
require('@nestjs/common').Logger.overrideLogger(false);
const { DutyRulesService } = require('./duty-rules.service');
const { createPrismaGrantStore } = require('../principal-grant.store');

// Replays the committed migration chain and drives the REAL service, repository
// and grant-store read against it. Prisma's tagged-template calls are mapped to
// PGlite's numbered parameters; the authority is a test double.
const adapter = (conn) => ({
  // Approve and publish write inside one transaction of the replayed database.
  $transaction: (fn) => conn.transaction((tx) => fn(adapter(tx))),
  // Called both as a tagged template and with one Prisma.sql object (the duty
  // lock); the object already carries numbered text and its values.
  $executeRaw: (first, ...rest) =>
    conn
      .query(
        Array.isArray(first)
          ? first.reduce((sql, part, i) => `${sql}$${i}${part}`)
          : first.text,
        Array.isArray(first) ? rest : first.values,
      )
      .then(() => 0),
  // Composed as Prisma composes it, so a nested SQL fragment is inlined.
  $queryRaw: (parts, ...values) => {
    const query = Prisma.sql(parts, ...values);
    return conn
      .query(query.text, query.values)
      .then((result) => result.rows);
  },
  // Existing legacy rows: the same predicate the adapter sends Prisma.
  access_duty_conflicts: {
    findMany: ({ where }) =>
      conn
        .query(
          `SELECT operation_a, operation_b FROM public.access_duty_conflicts
            WHERE tenant_id = $1
              AND (organization_id IS NULL OR organization_id = $2)`,
          [where.tenant_id, where.OR[1].organization_id],
        )
        .then((result) => result.rows),
  },
});

async function main() {
  const root = resolve(__dirname, '../../../..');
  const { replayChain } = await import(
    resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')
  );
  const { db, files, failures } = await replayChain(
    resolve(root, 'supabase/migrations'),
  );
  try {
    // Name the refused migration instead of failing later on a missing table.
    if (failures.length) throw new Error(JSON.stringify(failures));
    const tenant = randomUUID();
    const otherTenant = randomUUID();
    for (const id of [tenant, otherTenant]) {
      await db.query(
        `INSERT INTO public.tenants (id, name, type, slug, country_code)
          VALUES ($1::uuid, 'Rule fixture', 'school', $1::uuid::text, 'KE')`,
        [id],
      );
    }
    const newSchool = async (tenantId) => {
      const id = randomUUID();
      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
            VALUES ($1, $2, 'Rule school', 'school', true)`,
          [id, tenantId],
        );
        await tx.query(
          `INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
            VALUES ($1, $2, 'Rule school', 'k12', 'secondary')`,
          [tenantId, id],
        );
      });
      return id;
    };
    const school = await newSchool(tenant);
    const sibling = await newSchool(tenant);
    const foreign = await newSchool(otherTenant);

    const [drafter, approver] = [randomUUID(), randomUUID()];
    const yes = () => Promise.resolve(true);
    const service = new DutyRulesService(adapter(db), {
      isPlatformOperator: yes,
      hasFreshStepUp: yes,
      mayDraftSchoolRules: yes,
      isNamedApprover: yes,
    });
    const actor = (principalId) => ({
      principalId,
      sessionId: null,
      impersonated: false,
    });
    const publish = async (scope, pairs, base, effective_from) => {
      const draft = await service.draft(actor(drafter), scope, {
        intent_id: randomUUID(),
        base_version: base,
        reason: 'fixture',
        pairs,
      });
      await service.approve(actor(approver), scope, draft.id, {
        intent_id: randomUUID(),
      });
      // A platform publisher differs from the approver, a school one from the
      // drafter.
      const publication = await service.publish(
        actor(scope.kind === 'PLATFORM' ? drafter : approver),
        scope,
        draft.id,
        { intent_id: randomUUID(), effective_from },
      );
      return { draft, publication };
    };
    const inForce = async (tenantId, schoolId) =>
      (
        await db.transaction((tx) =>
          createPrismaGrantStore(adapter(tx)).dutyConflicts(tenantId, schoolId),
        )
      ).map((p) => `${p.operation_a}|${p.operation_b}`);
    const pair = (operation_a, operation_b) => ({ operation_a, operation_b });
    const platform = { kind: 'PLATFORM' };
    const own = { kind: 'SCHOOL', tenantId: tenant, organizationId: school };

    const before = await inForce(tenant, school);
    const first = await publish(platform, [pair('p.a', 'p.b')], 0);
    const mine = await publish(own, [pair('s.a', 's.b')], 0);
    const published = {
      school: await inForce(tenant, school),
      sibling: await inForce(tenant, sibling),
      foreign: await inForce(otherTenant, foreign),
      tenantWide: await inForce(tenant, null),
      wrongTenant: await inForce(otherTenant, school),
    };
    await publish(platform, [pair('p.c', 'p.d')], 1, '2999-01-01T00:00:00Z');
    const futureNotYet = await inForce(tenant, school);
    await publish(own, [], 1);
    const superseded = await inForce(tenant, school);
    const backdated = await publish(platform, [], 2, '2000-01-01T00:00:00Z');

    const refused = async (sql, values) => {
      try {
        await db.query(sql, values);
        return 'ACCEPTED';
      } catch (error) {
        return error.constraint || error.message;
      }
    };
    const tables = ['platform', 'school'].flatMap((scope) =>
      ['drafts', 'approvals', 'publications'].map(
        (kind) => `access_duty_${scope}_rule_${kind}`,
      ),
    );
    const security = await db.query(
      `SELECT c.relname, c.relrowsecurity,
              has_table_privilege('authenticated', c.oid, 'SELECT') AS readable,
              has_table_privilege('anon', c.oid, 'INSERT') AS writable
         FROM pg_class c WHERE c.relname = ANY($1) ORDER BY 1`,
      [tables],
    );
    const unapproved = await service.draft(actor(drafter), own, {
      intent_id: randomUUID(),
      base_version: 2,
      reason: 'fixture',
      pairs: [],
    });
    const insert = (table, extra, values) =>
      refused(
        `INSERT INTO public.${table}
          (tenant_id, organization_id, draft_id, drafted_by, intent_id,
           request_digest, ${extra})
          VALUES ($1, $2, $3, $4, gen_random_uuid(), repeat('a', 64), ${values
            .map((_v, i) => `$${i + 5}`)
            .join(', ')})`,
        [tenant, school, unapproved.id, drafter, ...values],
      );
    const direct = {
      selfApproval: await insert(
        'access_duty_school_rule_approvals',
        'approved_by',
        [drafter],
      ),
      withoutApproval: await insert(
        'access_duty_school_rule_publications',
        'published_by, version_no, effective_from',
        [approver, 3, '2999-01-01T00:00:00Z'],
      ),
      crossSchool: await refused(
        `INSERT INTO public.access_duty_school_rule_approvals
          (tenant_id, organization_id, draft_id, drafted_by, approved_by,
           intent_id, request_digest)
          VALUES ($1, $2, $3, $4, $5, gen_random_uuid(), repeat('a', 64))`,
        [tenant, sibling, unapproved.id, drafter, approver],
      ),
      schoolOfOtherTenant: await refused(
        `INSERT INTO public.access_duty_school_rule_drafts
          (tenant_id, organization_id, base_version, pair_count, reason, drafted_by,
           intent_id, request_digest)
          VALUES ($1, $2, 0, 0, 'x', $3, gen_random_uuid(), repeat('a', 64))`,
        [tenant, foreign, drafter],
      ),
    };
    const pending = await service.draft(actor(drafter), platform, {
      intent_id: randomUUID(),
      base_version: 3,
      reason: 'fixture',
      pairs: [],
    });
    await service.approve(actor(approver), platform, pending.id, {
      intent_id: randomUUID(),
    });
    direct.approverPublishes = await refused(
      `INSERT INTO public.access_duty_platform_rule_publications
        (draft_id, approved_by, published_by, version_no, effective_from,
         intent_id, request_digest)
        VALUES ($1, $2, $2, 4, '2999-01-01T00:00:00Z', gen_random_uuid(),
          repeat('a', 64))`,
      [pending.id, approver],
    );
    let foreignScope = 'ACCEPTED';
    try {
      await service.list(
        actor(drafter),
        { kind: 'SCHOOL', tenantId: tenant, organizationId: foreign },
        {},
      );
    } catch (error) {
      foreignScope = error.code;
    }
    const page = await service.list(actor(approver), own, { take: 1 });
    const rest = await service.list(actor(approver), own, {
      cursor: page.next_cursor,
    });
    const siblingList = await service.list(
      actor(approver),
      { kind: 'SCHOOL', tenantId: tenant, organizationId: sibling },
      {},
    );
    // FR-019: the lock the held-grant read takes, on a real transaction. The
    // grant rows come from Prisma, which is not part of this replay.
    const locks = await db.transaction(async (tx) => {
      await createPrismaGrantStore({
        ...adapter(tx),
        access_grants: { findMany: () => Promise.resolve([]) },
      }).findHeldGrants({
        tenantId: tenant,
        principalId: drafter,
        organizationId: school,
        at: new Date(),
      });
      const held = await tx.query(
        `SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory'`,
      );
      return held.rows[0].n;
    });
    // Last: if a guard is missing these statements really destroy rows.
    const mutations = {};
    for (const table of tables) {
      mutations[table] = [
        await refused(`UPDATE public.${table} SET intent_id = intent_id`),
        await refused(`DELETE FROM public.${table}`),
        await refused(`TRUNCATE public.${table} CASCADE`),
      ];
    }
    process.stdout.write(
      JSON.stringify({
        migrations: files.length,
        failures,
        before,
        published,
        futureNotYet,
        superseded,
        versions: [
          first.publication.version_no,
          mine.publication.version_no,
          backdated.publication.version_no,
        ],
        backdatedClamped:
          new Date(backdated.publication.effective_from).getTime() ===
          new Date(backdated.publication.published_at).getTime(),
        mutations,
        security: security.rows,
        direct,
        foreignScope,
        locks,
        listed: [page.items.length + rest.items.length, siblingList.items],
      }),
    );
  } finally {
    await db.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
