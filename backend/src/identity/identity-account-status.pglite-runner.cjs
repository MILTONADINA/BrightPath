// Feature 21 FR-016 / US-21.5: the account status transition on a real
// PostgreSQL engine with the whole committed migration chain (PGlite in a
// child process; jest cannot load PGlite in-process). Driven by
// identity-account-status.pglite.repo-contract.test.ts. No application
// environment and no network. The transition and every helper it calls are the
// production code; only the Prisma client is replaced, by the SQL it emits.
require('ts-node/register/transpile-only');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { Logger } = require('@nestjs/common');
const capabilities = require('../common/capabilities/identity.capabilities');
const {
  applyAccountStatusTransition,
} = require('./identity-account-status-transition.helper');
const {
  assertAnActiveOwnerRemains,
} = require('./identity-account-status-authority.helper');
const {
  parseOwedProviderRevoke,
} = require('../auth/provider-session-revoke-owed.helper');
const { ACCOUNT_STATUSES } = require('./identity-account-status.rules');
const {
  UNPROVEN_STATUS_CUSTODY,
} = require('./identity-account-status-edges.token');

// Stands in for a bound source that answers "this status is this tenant's
// alone to change". Production binds UNPROVEN_STATUS_CUSTODY.
const SOLE_CUSTODY = async () => true;

// OWNER-GRANT-001 is undecided, so the shipped capability table is empty and
// the product refuses everybody. This test table stands in for the decision.
const holds = capabilities.rolesGrantIdentityCapability;
const TEST_CAPABILITY_GRANTS = {
  admin: ['account.status.transition'],
  platform_admin: ['account.status.transition'],
  school_administrator: ['account.status.transition'],
};
capabilities.rolesGrantIdentityCapability = (roles, capability) =>
  holds(roles, capability, TEST_CAPABILITY_GRANTS);
const REASONS = ['security_review', 'self'];

const root = resolve(__dirname, '../../..');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const OTHER_TENANT = id(2);
const SCHOOL = id(3);
const ADMIN = id(10);
const SUBJECT = id(11);
const BYSTANDER = id(12);
const FOREIGN = id(13);
const SOLE_OWNER = id(14);
const SECOND = id(15);
const OTHER_SCHOOL = id(4);
const EDGES = ACCOUNT_STATUSES.flatMap((from) =>
  ACCOUNT_STATUSES.filter((to) => to !== from).map((to) => [from, to]),
);

// ---- the Prisma calls the production code makes, as PostgreSQL ----
const OPS = { not: '<>', lt: '<', lte: '<=', gt: '>', gte: '>=' };
const plain = (v) =>
  v !== null &&
  typeof v === 'object' &&
  !(v instanceof Date) &&
  !Array.isArray(v);
function whereSql(where, values) {
  const parts = [];
  const bind = (v) => `$${values.push(v)}`;
  for (const [key, value] of Object.entries(where || {})) {
    if (value === undefined) continue;
    if (key === 'OR') {
      parts.push(`(${value.map((c) => whereSql(c, values)).join(' OR ')})`);
    } else if (value === null) parts.push(`${key} IS NULL`);
    else if (plain(value)) {
      for (const [op, operand] of Object.entries(value)) {
        if (op === 'in')
          parts.push(`${key}::text = ANY(${bind(operand)}::text[])`);
        else if (op === 'notIn')
          parts.push(`NOT (${key}::text = ANY(${bind(operand)}::text[]))`);
        else if (op === 'not' && operand === null)
          parts.push(`${key} IS NOT NULL`);
        else if (OPS[op]) parts.push(`${key} ${OPS[op]} ${bind(operand)}`);
        else throw new Error(`unsupported operator ${op}`);
      }
    } else parts.push(`${key} = ${bind(value)}`);
  }
  return parts.length ? parts.join(' AND ') : 'true';
}
const param = (v) => (plain(v) ? JSON.stringify(v) : v);
const revive = (table) => (row) =>
  row && table === 'public.audit_facts' && row.sequence !== undefined
    ? { ...row, sequence: BigInt(row.sequence) }
    : row;
function model(db, table) {
  return {
    async findMany({ where, select, take, distinct, orderBy } = {}) {
      const values = [];
      const cols = select ? Object.keys(select).join(', ') : '*';
      const order = orderBy
        ? ` ORDER BY ${Object.entries(orderBy)
            .map(([k, d]) => `${k} ${d}`)
            .join(', ')}`
        : '';
      const sql = `SELECT ${distinct ? 'DISTINCT ' : ''}${cols} FROM ${table}
        WHERE ${whereSql(where, values)}${order}${take ? ` LIMIT ${take}` : ''}`;
      return (await db.query(sql, values)).rows.map(revive(table));
    },
    async findFirst(args) {
      return (await this.findMany({ ...args, take: 1 }))[0] ?? null;
    },
    async findUnique(args) {
      return this.findFirst(args);
    },
    async count({ where }) {
      const values = [];
      const sql = `SELECT count(*)::int n FROM ${table} WHERE ${whereSql(where, values)}`;
      return (await db.query(sql, values)).rows[0].n;
    },
    async updateMany({ where, data }) {
      const values = [];
      const sets = Object.entries(data).map(
        ([k, v]) => `${k} = $${values.push(param(v))}`,
      );
      const sql = `UPDATE ${table} SET ${sets.join(', ')} WHERE ${whereSql(where, values)}`;
      return { count: (await db.query(sql, values)).affectedRows ?? 0 };
    },
    async deleteMany({ where }) {
      const values = [];
      const sql = `DELETE FROM ${table} WHERE ${whereSql(where, values)}`;
      return { count: (await db.query(sql, values)).affectedRows ?? 0 };
    },
    async create({ data }) {
      const keys = Object.keys(data).filter((k) => data[k] !== undefined);
      const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys
        .map((_, i) => `$${i + 1}`)
        .join(', ')}) RETURNING *`;
      return revive(table)(
        (
          await db.query(
            sql,
            keys.map((k) => param(data[k])),
          )
        ).rows[0],
      );
    },
  };
}
function client(db) {
  const raw = (query, rest) =>
    Array.isArray(query)
      ? {
          text: query.reduce((s, part, i) => `${s}$${i}${part}`),
          values: rest,
        }
      : { text: query.text, values: query.values };
  const tx = {
    $queryRaw: async (query, ...rest) => {
      const { text, values } = raw(query, rest);
      return (await db.query(text, values)).rows;
    },
    $executeRaw: async (query, ...rest) => {
      const { text, values } = raw(query, rest);
      return (await db.query(text, values)).affectedRows ?? 0;
    },
  };
  for (const name of [
    'profiles',
    'user_roles',
    'user_sessions',
    'audit_logs',
    'audit_facts',
    'notifications',
    'job_queue',
    'trusted_devices',
    'access_grants',
    'access_grant_revocations',
    'platform_grant_revocations',
    'organizations',
  ])
    tx[name] = model(db, `public.${name}`);
  tx.public_users = model(db, 'public.users');
  tx.$transaction = async (work) => {
    await db.exec('BEGIN');
    try {
      const result = await work(tx);
      await db.exec('COMMIT');
      return result;
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  };
  return tx;
}

async function seed(db) {
  const run = (sql, values) => db.query(sql, values);
  for (const [tenant, slug] of [
    [TENANT, 'status-a'],
    [OTHER_TENANT, 'status-b'],
  ])
    await run(
      `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, $2, 'school', $2, 'KE')`,
      [tenant, slug],
    );
  // A leaf organization needs its one school profile in the same transaction.
  await db.exec(`BEGIN;
    INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${SCHOOL}', '${TENANT}', 'Leaf', 'school');
    INSERT INTO public.schools (tenant_id, organization_id, name, type, country, is_active)
      VALUES ('${TENANT}', '${SCHOOL}', 'Leaf', 'secondary', 'KE', true);
    INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${OTHER_SCHOOL}', '${OTHER_TENANT}', 'Other leaf', 'school');
    INSERT INTO public.schools (tenant_id, organization_id, name, type, country, is_active)
      VALUES ('${OTHER_TENANT}', '${OTHER_SCHOOL}', 'Other leaf', 'secondary', 'KE', true);
    COMMIT;`);
  const people = [
    [ADMIN, TENANT, 'admin'],
    [SUBJECT, TENANT, 'teacher'],
    [BYSTANDER, TENANT, 'teacher'],
    [FOREIGN, OTHER_TENANT, 'teacher'],
    [SOLE_OWNER, TENANT, 'owner'],
    [SECOND, TENANT, 'teacher'],
  ];
  for (const [user, tenant, role] of people) {
    const email = `${user.slice(-4)}@example.test`;
    await run(`INSERT INTO auth.users (id, email) VALUES ($1, $2)`, [
      user,
      email,
    ]);
    await run(
      `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
       VALUES ($1, $2, $3, 'Test', 'Person') ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id`,
      [user, tenant, email],
    );
    await run(
      `SELECT set_config('app.tenant_bind_reason', 'provisioning_create', false)`,
    );
    await run(
      `INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
       VALUES ($1, $2, $3, 'Test Person', 'active')
       ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'active'`,
      [user, tenant, email],
    );
    await run(
      `INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES ($1, $2, $3)`,
      [user, tenant, role],
    );
    await run(
      `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active)
       VALUES ($1, $2, $3, now() + interval '1 hour', true)`,
      [user, tenant, `device-${user.slice(-4)}`],
    );
    await run(
      `INSERT INTO public.bff_session_principals (user_id) VALUES ($1)`,
      [user],
    );
  }
}

const results = {};
async function scenario(name, work) {
  try {
    await work();
    results[name] = 'pass';
  } catch (error) {
    results[name] = String(error?.message ?? error).slice(0, 600);
  }
}

async function main() {
  Logger.overrideLogger(false);
  const { replayChain } = await import(
    pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'))
  );
  const { db } = await replayChain(resolve(root, 'supabase/migrations'));
  await seed(db);
  const prisma = client(db);
  const rows = async (sql, values) => (await db.query(sql, values)).rows;
  let intent = 100;
  const apply = (subject, to, over = {}) =>
    applyAccountStatusTransition(
      {
        prisma: over.prisma ?? prisma,
        edges: EDGES,
        reasonCodes: REASONS,
        custody: over.custody ?? SOLE_CUSTODY,
      },
      { tenantId: TENANT, actorId: over.actor ?? ADMIN },
      subject,
      {
        intent_id: over.intent ?? id(intent++),
        to_status: to,
        reason_code: over.reason ?? 'security_review',
      },
    );
  const state = async (user) => ({
    status: (
      await rows(`SELECT status FROM public.profiles WHERE id = $1`, [user])
    )[0].status,
    live: (
      await rows(
        `SELECT session_token FROM public.user_sessions WHERE user_id = $1 AND is_active`,
        [user],
      )
    ).length,
    epoch: (
      await rows(
        `SELECT epoch FROM public.bff_session_principals WHERE user_id = $1`,
        [user],
      )
    )[0].epoch,
    owed: (
      await rows(
        `SELECT 1 FROM public.job_queue WHERE queue = 'provider-session-revoke' AND payload->>'authUserId' = $1`,
        [user],
      )
    ).length,
    notices: (
      await rows(`SELECT 1 FROM public.notifications WHERE recipient_id = $1`, [
        user,
      ])
    ).length,
    audits: (
      await rows(
        `SELECT 1 FROM public.audit_logs WHERE resource_id = $1 AND action = 'identity.account.status_changed'`,
        [user],
      )
    ).length,
  });

  await scenario(
    'the status events table refuses an account with no principal record',
    async () => {
      await assert.rejects(
        db.query(
          `INSERT INTO public.identity_account_status_events
           (tenant_id, principal_id, from_status, to_status, effective_at, actor_id, reason, intent_id, request_digest)
         VALUES ($1, $2, 'active', 'suspended', now(), $3, 'security_review', $4, $5)`,
          [TENANT, SUBJECT, ADMIN, id(99), 'a'.repeat(64)],
        ),
        /identity_account_status_events_principal_fk/,
      );
    },
  );

  const before = {
    subject: await state(SUBJECT),
    bystander: await state(BYSTANDER),
  };
  let first;
  await scenario(
    'an allowed edge changes that account and ends only its sessions',
    async () => {
      for (const user of [SUBJECT, BYSTANDER])
        await db.query(
          `INSERT INTO public.trusted_devices (user_id, device_fingerprint) VALUES ($1, 'fp')`,
          [user],
        );
      first = await apply(SUBJECT, 'suspended', { intent: id(50) });
      assert.deepEqual(
        await rows(`SELECT user_id FROM public.trusted_devices`, []),
        [{ user_id: BYSTANDER }],
      );
      const subject = await state(SUBJECT);
      assert.equal(subject.status, 'suspended');
      assert.equal(subject.live, 0);
      assert.equal(Number(subject.epoch), Number(before.subject.epoch) + 1);
      assert.equal(subject.owed, 1);
      assert.equal(subject.notices, 1);
      assert.equal(subject.audits, 1);
      assert.deepEqual(await state(BYSTANDER), before.bystander);
      const cutoff = await rows(
        `SELECT is_active FROM public.user_sessions WHERE user_id = $1 AND session_token LIKE '__brightpath_revoke_all__%'`,
        [SUBJECT],
      );
      assert.deepEqual(cutoff, [{ is_active: false }]);
    },
  );

  await scenario(
    'the audit row and the chained fact carry ids and codes only',
    async () => {
      const [log] = await rows(
        `SELECT user_id, resource_id, intent_id, changes FROM public.audit_logs
        WHERE action = 'identity.account.status_changed' AND resource_id = $1`,
        [SUBJECT],
      );
      assert.equal(log.user_id, ADMIN);
      assert.equal(log.intent_id, id(50));
      assert.deepEqual(Object.keys(log.changes).sort(), [
        'effective_at',
        'from_status',
        'reason_code',
        'request_digest',
        'to_status',
      ]);
      const facts = await rows(
        `SELECT principal_id, target_ref FROM public.audit_facts WHERE intent_id = $1`,
        [id(50)],
      );
      assert.deepEqual(facts, [
        { principal_id: ADMIN, target_ref: `identity_account:${SUBJECT}` },
      ]);
    },
  );

  await scenario(
    'a replay answers the same and writes once, another request is refused',
    async () => {
      const settled = await state(SUBJECT);
      assert.deepEqual(
        await apply(SUBJECT, 'suspended', { intent: id(50) }),
        first,
      );
      await assert.rejects(
        apply(SUBJECT, 'closed', { intent: id(50) }),
        (e) =>
          e.getResponse().code ===
          'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      );
      assert.deepEqual(await state(SUBJECT), settled);
    },
  );

  await scenario(
    'an account of another tenant is not found and untouched',
    async () => {
      const foreign = await state(FOREIGN);
      await assert.rejects(apply(FOREIGN, 'closed'), {
        code: 'RESOURCE.NOT_FOUND',
      });
      assert.deepEqual(await state(FOREIGN), foreign);
    },
  );

  await scenario(
    'a restricted account cannot reactivate itself by an upper-case id',
    async () => {
      const caps = 'abcdef00-0000-4000-8000-000000000016';
      await db.query(
        `INSERT INTO auth.users (id, email) VALUES ($1, 'caps@example.test')`,
        [caps],
      );
      await db.query(
        `SELECT set_config('app.tenant_bind_reason', 'provisioning_create', false)`,
      );
      await db.query(
        `INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
       VALUES ($1, $2, 'caps@example.test', 'Test Person', 'restricted')
       ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'restricted'`,
        [caps, TENANT],
      );
      await db.query(
        `INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES ($1, $2, 'admin')`,
        [caps, TENANT],
      );
      await assert.rejects(
        applyAccountStatusTransition(
          {
            prisma,
            edges: EDGES,
            reasonCodes: REASONS,
            custody: SOLE_CUSTODY,
          },
          { tenantId: TENANT, actorId: caps },
          caps.toUpperCase(),
          { intent_id: id(60), to_status: 'active', reason_code: 'self' },
        ),
        { code: 'IDENTITY.STATUS.EDGE_FORBIDDEN' },
      );
      const [row] = await rows(
        `SELECT status FROM public.profiles WHERE id = $1`,
        [caps],
      );
      assert.equal(row.status, 'restricted');
    },
  );

  await scenario(
    'a failed audit write rolls back status, sessions, outbox and notice',
    async () => {
      const settled = await state(SECOND);
      await db.exec(`CREATE FUNCTION public.test_refuse_fact() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'test audit store down'; END $$;
      CREATE TRIGGER test_refuse_fact BEFORE INSERT ON public.audit_facts
      FOR EACH ROW EXECUTE FUNCTION public.test_refuse_fact();`);
      try {
        await assert.rejects(apply(SECOND, 'suspended'), {
          code: 'AUDIT.WRITE.FAILED',
        });
      } finally {
        await db.exec(`DROP TRIGGER test_refuse_fact ON public.audit_facts`);
      }
      assert.deepEqual(await state(SECOND), settled);
    },
  );

  await scenario(
    'a status that changed after the read writes nothing',
    async () => {
      const racing = client(db);
      const read = racing.profiles.findFirst.bind(racing.profiles);
      racing.profiles.findFirst = async (args) => {
        const seen = await read(args);
        await db.query(
          `UPDATE public.profiles SET status = 'compromised' WHERE id = $1`,
          [SECOND],
        );
        return seen;
      };
      const settled = await state(SECOND);
      await assert.rejects(apply(SECOND, 'suspended', { prisma: racing }), {
        code: 'STALE_VERSION',
      });
      // The rival write was inside this transaction here, so it rolled back too.
      assert.deepEqual(await state(SECOND), settled);
    },
  );

  let serial = 1000;
  const next = () => id(serial++);
  const person = async ({
    tenant = TENANT,
    role = null,
    status = 'active',
  } = {}) => {
    const user = next();
    const email = `p${user.slice(-6)}@example.test`;
    await db.query(`INSERT INTO auth.users (id, email) VALUES ($1, $2)`, [
      user,
      email,
    ]);
    await db.query(
      `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
       VALUES ($1, $2, $3, 'Test', 'Person') ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id`,
      [user, tenant, email],
    );
    await db.query(
      `SELECT set_config('app.tenant_bind_reason', 'provisioning_create', false)`,
    );
    await db.query(
      `INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
       VALUES ($1, $2, $3, 'Test Person', $4)
       ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = EXCLUDED.status`,
      [user, tenant, email, status],
    );
    if (role) await legacy(user, role, tenant);
    return user;
  };
  const legacy = (user, role, tenant = TENANT) =>
    db.query(
      `INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES ($1, $2, $3)`,
      [user, tenant, role],
    );
  const grant = async (user, role, over = {}) => {
    const platform = role === 'platform_operator';
    const tenant = platform ? null : (over.tenant ?? TENANT);
    const school = platform ? null : (over.school ?? SCHOOL);
    const key = next().replace(/-/g, '').padEnd(64, '0');
    const [row] = await rows(
      `INSERT INTO public.access_grants
         (tenant_id, scope_kind, organization_id, principal_id, role, operations,
          effective_from, status, granted_by, intent_id, request_digest, grant_key)
       VALUES ($1, $2, $3, $4, $5, ARRAY['test.operation'], now() - interval '1 hour',
          'ACTIVE', $6, $7, $8, $8) RETURNING id`,
      [
        tenant,
        platform ? 'PLATFORM' : 'SCHOOL',
        school,
        user,
        role,
        user === ADMIN ? SUBJECT : ADMIN,
        next(),
        key,
      ],
    );
    return row.id;
  };
  // AC19: a platform operator as stored: no tenant, one live platform grant.
  let platformOperator;
  const operatorActor = async () => {
    if (!platformOperator) {
      platformOperator = await person({ tenant: null });
      await grant(platformOperator, 'platform_operator');
    }
    return platformOperator;
  };

  await scenario('the final tenant owner cannot be suspended', async () => {
    const settled = await state(SOLE_OWNER);
    // Only the platform ceiling reaches an owner; the guard then holds.
    await assert.rejects(
      apply(SOLE_OWNER, 'suspended', { actor: await operatorActor() }),
      (e) => e.getStatus() === 409,
    );
    assert.deepEqual(await state(SOLE_OWNER), settled);
  });

  await scenario(
    'an owner who cannot act does not count as a remaining owner',
    async () => {
      await db.query(
        `INSERT INTO public.user_roles (user_id, tenant_id, role) VALUES ($1, $2, 'owner')`,
        [SECOND, TENANT],
      );
      await db.query(
        `UPDATE public.profiles SET status = 'suspended' WHERE id = $1`,
        [SECOND],
      );
      const settled = await state(SOLE_OWNER);
      await assert.rejects(
        apply(SOLE_OWNER, 'suspended', {
          intent: id(70),
          actor: await operatorActor(),
        }),
        (e) => e.getStatus() === 409,
      );
      assert.deepEqual(await state(SOLE_OWNER), settled);
      await db.query(
        `UPDATE public.profiles SET status = 'active' WHERE id = $1`,
        [SECOND],
      );
      await apply(SOLE_OWNER, 'suspended', {
        intent: id(70),
        actor: await operatorActor(),
      });
      assert.equal((await state(SOLE_OWNER)).status, 'suspended');
    },
  );

  // ---- repair round 1: the verifier's findings, on fresh accounts ----
  const statusOf = async (user) =>
    (await rows(`SELECT status FROM public.profiles WHERE id = $1`, [user]))[0]
      .status;
  const hyphenless = (uuid) => uuid.replace(/-/g, '');
  const code = (expected) => (error) => {
    assert.equal(error.code ?? error.getResponse?.().code, expected);
    return true;
  };
  const inTx = (work) => prisma.$transaction(work);

  await scenario(
    'no account reactivates itself by a hyphenless or braced id',
    async () => {
      for (const spell of [hyphenless, (v) => `{${v}}`]) {
        const self = await person({ role: 'admin', status: 'restricted' });
        await assert.rejects(
          apply(spell(self), 'active', { actor: self, reason: 'self' }),
          code('IDENTITY.STATUS.EDGE_FORBIDDEN'),
        );
        assert.equal(await statusOf(self), 'restricted');
      }
    },
  );

  await scenario('no account changes its own status on any edge', async () => {
    const self = await person({ role: 'admin' });
    for (const to of ['suspended', 'closed', 'pending']) {
      await assert.rejects(
        apply(self, to, { actor: self }),
        code('IDENTITY.STATUS.EDGE_FORBIDDEN'),
      );
    }
    assert.equal(await statusOf(self), 'active');
  });

  await scenario(
    'a hyphenless subject id still queues a provider revoke the drain can read',
    async () => {
      const target = await person({ role: 'teacher' });
      const answer = await apply(hyphenless(target), 'suspended');
      assert.equal(answer.principal_id, target);
      const owed = await rows(
        `SELECT payload, dedupe_key FROM public.job_queue
          WHERE queue = 'provider-session-revoke'
            AND replace(payload->>'authUserId', '-', '') = $1`,
        [hyphenless(target)],
      );
      assert.equal(owed.length, 1);
      assert.equal(parseOwedProviderRevoke(owed[0].payload).authUserId, target);
      assert.ok(owed[0].dedupe_key.includes(target));
    },
  );

  await scenario(
    'other spellings of the actor and intent ids replay the same request',
    async () => {
      const target = await person({ role: 'teacher' });
      const intent = next();
      const first = await apply(target, 'suspended', { intent });
      const again = await apply(`{${target}}`, 'suspended', {
        intent: hyphenless(intent),
        actor: hyphenless(ADMIN),
      });
      assert.deepEqual(again, first);
    },
  );

  // Canonical access_grants roles (OWNER-GRANT-001).
  const head = await person({ role: 'admin' });
  await grant(head, 'school_administrator');

  for (const role of ['teacher', 'finance_preparer', 'finance_approver']) {
    await scenario(
      `a school administrator suspends a ${role} grant holder`,
      async () => {
        const target = await person();
        await grant(target, role);
        await apply(target, 'suspended', { actor: head });
        assert.equal(await statusOf(target), 'suspended');
      },
    );
  }

  await scenario(
    'without the canonical grant the refusal is stable and names no role',
    async () => {
      const target = await person();
      await grant(target, 'finance_approver');
      await assert.rejects(apply(target, 'suspended'), (error) => {
        assert.equal(error.code, 'ACCESS.GRANT.CEILING_EXCEEDED');
        assert.ok(
          !/finance|approver/i.test(JSON.stringify(error.getResponse())),
        );
        return true;
      });
      assert.equal(await statusOf(target), 'active');
    },
  );

  const operator = await operatorActor();

  await scenario(
    'the last active school administrator cannot be suspended',
    async () => {
      const spare = await person({ status: 'suspended' });
      await grant(spare, 'school_administrator');
      await assert.rejects(
        apply(head, 'suspended', { actor: operator }),
        code('ACCESS.GRANT.LAST_ADMINISTRATOR'),
      );
      assert.equal(await statusOf(head), 'active');
    },
  );

  await scenario(
    'a platform operator may contain a second school administrator',
    async () => {
      const second = await person();
      await grant(second, 'school_administrator');
      await assert.rejects(
        apply(second, 'compromised', { actor: head }),
        code('ACCESS.GRANT.CEILING_EXCEEDED'),
      );
      await apply(second, 'compromised', { actor: operator });
      assert.equal(await statusOf(second), 'compromised');
    },
  );

  await scenario(
    'a grant-only school administrator suspends a teacher',
    async () => {
      const grantOnly = await person();
      await grant(grantOnly, 'school_administrator');
      const target = await person({ role: 'teacher' });
      await db.query(
        `UPDATE public.user_roles SET organization_id = $1 WHERE user_id = $2`,
        [SCHOOL, target],
      );
      await apply(target, 'suspended', { actor: grantOnly });
      assert.equal(await statusOf(target), 'suspended');
    },
  );

  // The three tenant predicates of the last-active-owner read, one each.
  const newTenant = async () => {
    const tenant = next();
    await db.query(
      `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, $2, 'school', $2, 'KE')`,
      [tenant, `status-${tenant.slice(-6)}`],
    );
    return tenant;
  };
  const activeOwnerElsewhere = await person({
    tenant: OTHER_TENANT,
    role: 'owner',
  });

  await scenario(
    'an active owner of another tenant is no successor',
    async () => {
      const tenant = await newTenant();
      const sole = await person({ tenant, role: 'owner' });
      await assert.rejects(
        inTx((tx) => assertAnActiveOwnerRemains(tx, tenant, sole)),
        (e) => e.getStatus() === 409,
      );
    },
  );

  await scenario(
    'an owner row whose profile is in another tenant is no successor',
    async () => {
      const tenant = await newTenant();
      const sole = await person({ tenant, role: 'owner' });
      await legacy(activeOwnerElsewhere, 'owner', tenant);
      await assert.rejects(
        inTx((tx) => assertAnActiveOwnerRemains(tx, tenant, sole)),
        (e) => e.getStatus() === 409,
      );
    },
  );

  await scenario(
    'an owner of another tenant only is not this tenant owner',
    async () => {
      const tenant = await newTenant();
      await inTx((tx) =>
        assertAnActiveOwnerRemains(tx, tenant, activeOwnerElsewhere),
      );
    },
  );

  // AC8: two fresh accounts that differ only in what another tenant holds.
  const likeHeldHereOnly = async (addElsewhere) => {
    const held = await person({ role: 'teacher' });
    const alone = await person({ role: 'teacher' });
    await addElsewhere(held);
    const outcome = (user, over) =>
      apply(user, 'closed', over).then(
        (a) => ({ from: a.from_status, to: a.to_status }),
        (e) => ({ status: e.getStatus(), response: e.getResponse() }),
      );
    // The shipped binding: the same refusal for both, nothing written.
    const unsourced = { custody: UNPROVEN_STATUS_CUSTODY };
    const refused = await outcome(alone, unsourced);
    assert.equal(refused.response?.code, 'IDENTITY.STATUS.EDGE_FORBIDDEN');
    assert.deepEqual(await outcome(held, unsourced), refused);
    assert.equal(await statusOf(held), 'active');
    // A source that answers the same for both: the same change for both.
    assert.deepEqual(await outcome(held), await outcome(alone));
    assert.equal(await statusOf(held), 'closed');
  };

  await scenario(
    'an account with a role row in another tenant answers like one held here only',
    () => likeHeldHereOnly((user) => legacy(user, 'teacher', OTHER_TENANT)),
  );

  await scenario(
    'an account with a canonical grant in another tenant answers like one held here only',
    () =>
      likeHeldHereOnly((user) =>
        db.query(
          `INSERT INTO public.access_grants
             (tenant_id, scope_kind, principal_id, operations, effective_from,
              status, granted_by, intent_id, request_digest, grant_key)
           VALUES ($1, 'TENANT', $2, ARRAY['test.operation'], now() - interval '1 hour',
              'ACTIVE', $3, $4, $5, $5)`,
          [OTHER_TENANT, user, FOREIGN, next(), 'd'.repeat(64)],
        ),
      ),
  );

  await scenario(
    'no school or role of another tenant is read back',
    async () => {
      const target = await person({ role: 'teacher' });
      await legacy(target, 'librarian', OTHER_TENANT);
      await db.query(
        `UPDATE public.user_roles SET organization_id = $1 WHERE user_id = $2 AND tenant_id = $3`,
        [OTHER_SCHOOL, target, OTHER_TENANT],
      );
      await grant(target, 'finance_approver', {
        tenant: OTHER_TENANT,
        school: OTHER_SCHOOL,
      });
      const seen = [];
      const spy = client(db);
      const read = spy.$queryRaw;
      spy.$queryRaw = async (...args) => {
        const result = await read(...args);
        seen.push(result);
        return result;
      };
      await apply(target, 'closed', { prisma: spy });
      const text = JSON.stringify(seen);
      for (const foreign of [OTHER_SCHOOL, 'librarian', 'finance_approver'])
        assert.ok(!text.includes(foreign), `read back ${foreign}`);
    },
  );

  await scenario('a revoked grant does not raise the ceiling', async () => {
    const target = await person({ role: 'teacher' });
    for (const [tenant, school] of [
      [TENANT, SCHOOL],
      [OTHER_TENANT, OTHER_SCHOOL],
    ]) {
      const grantId = await grant(target, 'finance_approver', {
        tenant,
        school,
      });
      await db.query(
        `INSERT INTO public.access_grant_revocations
             (tenant_id, organization_id, grant_id, revoked_by, revoked_at, intent_id, request_digest)
           VALUES ($1, $2, $3, $4, now(), $5, $6)`,
        [tenant, school, grantId, ADMIN, next(), 'b'.repeat(64)],
      );
    }
    const platformGrant = await grant(target, 'platform_operator');
    await db.query(
      `INSERT INTO public.platform_grant_revocations
           (grant_id, revoked_by, revoked_at, intent_id, request_digest)
         VALUES ($1, $2, now(), $3, $4)`,
      [platformGrant, ADMIN, next(), 'c'.repeat(64)],
    );
    await apply(target, 'suspended');
    assert.equal(await statusOf(target), 'suspended');
  });

  await scenario(
    'every role and grant write locks the identity row in the database',
    async () => {
      const triggers = await rows(
        `SELECT t.tgname, p.prosrc FROM pg_trigger t
           JOIN pg_proc p ON p.oid = t.tgfoid
          WHERE t.tgname IN ('access_grants_profile_membership_lock',
                             'user_roles_profile_membership_lock')
          ORDER BY t.tgname`,
      );
      assert.deepEqual(
        triggers.map((t) => t.tgname),
        [
          'access_grants_profile_membership_lock',
          'user_roles_profile_membership_lock',
        ],
      );
      for (const { prosrc } of triggers) {
        assert.match(prosrc, /FROM auth\.users[^;]*FOR UPDATE/);
      }
    },
  );

  await db.close();
  process.stdout.write(JSON.stringify(results));
}

main().catch((error) => {
  process.stderr.write(String(error?.stack ?? error));
  process.exit(1);
});
