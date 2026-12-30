// Whole committed migration chain; synthetic rows, no application environment or network.
require('ts-node/register/transpile-only');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { CeremonyLinkStore } = require('./ceremony-link.store');
const root = resolve(__dirname, '../../../..');

// Prisma-shaped transport only: the production store makes the decisions;
// PostgreSQL executes its predicates, ordering, limits, writes and constraints.
function adapter(conn, errors) {
  const columns = new Set([
    'id',
    'user_id',
    'purpose',
    'created_at',
    'expires_at',
    'consumed_at',
    'invalidated_at',
    'token_digest',
    'origin',
  ]);
  const column = (name) => {
    assert.ok(columns.has(name), `unexpected column ${name}`);
    return name;
  };
  const predicate = (where, values) =>
    Object.entries(where)
      .map(([key, value]) => {
        const name = column(key);
        if (value === null) return `${name} IS NULL`;
        if (value instanceof Date || typeof value !== 'object') {
          values.push(value);
          return `${name} = $${values.length}`;
        }
        return Object.entries(value)
          .map(([op, operand]) => {
            values.push(operand);
            const param = `$${values.length}`;
            if (op === 'in') return `${name} = ANY(${param}::uuid[])`;
            assert.ok(op === 'gt' || op === 'gte', `unexpected operator ${op}`);
            return `${name} ${op === 'gt' ? '>' : '>='} ${param}`;
          })
          .join(' AND ');
      })
      .join(' AND ');
  const query = async (sql, values) => {
    try {
      return await conn.query(sql, values);
    } catch (error) {
      errors.push({ code: error.code, constraint: error.constraint });
      throw error;
    }
  };
  return {
    $executeRaw: async (sql) =>
      (await query(sql.text, sql.values)).affectedRows ?? 0,
    bff_ceremony_links: {
      async count({ where }) {
        const values = [];
        return (
          await query(
            `SELECT count(*)::int AS n FROM public.bff_ceremony_links
          WHERE ${predicate(where, values)}`,
            values,
          )
        ).rows[0].n;
      },
      async findMany({ where, orderBy, select, take }) {
        assert.ok(
          Number.isInteger(take) && take > 0,
          'live reads must be bounded',
        );
        assert.deepEqual(orderBy, { created_at: 'asc' });
        const values = [];
        const filter = predicate(where, values);
        values.push(take);
        return (
          await query(
            `SELECT ${Object.keys(select).map(column).join(', ')}
          FROM public.bff_ceremony_links WHERE ${filter}
          ORDER BY created_at ASC LIMIT $${values.length}`,
            values,
          )
        ).rows;
      },
      async updateMany({ where, data }) {
        const values = [];
        const sets = Object.entries(data).map(([key, value]) => {
          values.push(value);
          return `${column(key)} = $${values.length}`;
        });
        return {
          count:
            (
              await query(
                `UPDATE public.bff_ceremony_links SET ${sets.join(', ')}
          WHERE ${predicate(where, values)}`,
                values,
              )
            ).affectedRows ?? 0,
        };
      },
      async create({ data }) {
        const keys = Object.keys(data).map(column);
        return (
          await query(
            `INSERT INTO public.bff_ceremony_links (${keys.join(', ')})
          VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
            Object.values(data),
          )
        ).rows[0];
      },
    },
  };
}

async function issuanceProbes(db) {
  const limits = {
    recoveryLinkMs: 1800000,
    setupLinkMs: 259200000,
    issueLimit: 3,
    // Valid shorter window lets even recovery links span successive windows.
    issueWindowMs: 60000,
    claimAttempts: 3,
    verifyLimit: 3,
    verifyWindowMs: 900000,
  };
  const errors = [];
  const store = new CeremonyLinkStore(
    {
      ...adapter(db, errors),
      $transaction: (fn) => db.transaction((tx) => fn(adapter(tx, errors))),
    },
    limits,
  );
  const probes = {};
  for (const [purpose, ceremony, lifetime] of [
    ['RECOVERY', 'PASSWORD_RECOVERY', limits.recoveryLinkMs],
    ['SETUP', 'ACCOUNT_SETUP', limits.setupLinkMs],
  ]) {
    for (const scenario of ['secondIssue', 'oldestAtLimit']) {
      const user = randomUUID();
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [
        user,
        `${user}@example.test`,
      ]);
      const now = Date.parse('2026-12-09T00:00:00Z');
      const rows = async () =>
        (
          await db.query(
            `SELECT id, invalidated_at,
          extract(epoch FROM expires_at - created_at)::int AS seconds
        FROM public.bff_ceremony_links WHERE user_id = $1 AND purpose = $2
        ORDER BY created_at ASC LIMIT 10`,
            [user, purpose],
          )
        ).rows;
      const liveCount = async (at = now) =>
        (
          await db.query(
            `SELECT count(*)::int AS n FROM public.bff_ceremony_links
             WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL
               AND invalidated_at IS NULL AND expires_at > $3`,
            [user, purpose, new Date(at)],
          )
        ).rows[0].n;
      try {
        const first = await store.issue(
          user,
          ceremony,
          'https://example.test',
          now,
        );
        assert.ok(first);
        const second = await store.issue(
          user,
          ceremony,
          'https://example.test',
          now + 1,
        );
        assert.ok(second);
        assert.notEqual(first.linkId, second.linkId);
        assert.equal(await liveCount(), 2);
        assert.ok((await rows()).every((r) => r.seconds === lifetime / 1000));
        if (scenario === 'oldestAtLimit') {
          assert.ok(
            await store.issue(user, ceremony, 'https://example.test', now + 2),
          );
          assert.equal(await liveCount(), limits.issueLimit);
          assert.equal(
            await store.issue(user, ceremony, 'https://example.test', now + 3),
            null,
          );
          assert.equal(await liveCount(), limits.issueLimit);
          const nextWindow = now + limits.issueWindowMs + 10;
          assert.ok(
            await store.issue(
              user,
              ceremony,
              'https://example.test',
              nextWindow,
            ),
          );
          assert.equal(await liveCount(nextWindow), limits.issueLimit);
          const persisted = await rows();
          assert.equal(persisted[0].id, first.linkId);
          assert.equal(persisted[0].invalidated_at.getTime(), nextWindow);
          assert.ok(persisted.slice(1).every((r) => r.invalidated_at === null));
        }
        probes[`${purpose}.${scenario}`] = { pass: true };
      } catch (error) {
        probes[`${purpose}.${scenario}`] = {
          pass: false,
          error: String(error.message),
          databaseErrors: errors.slice(),
        };
      }
    }
  }
  return probes;
}

async function main() {
  const { replayChain } = await import(
    resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')
  );
  const { db, files, failures } = await replayChain(
    resolve(root, 'supabase/migrations'),
  );
  const out = {
    migrations: files.length,
    replayFailures: failures,
    probes: {},
  };
  try {
    if (process.argv.includes('--recreate-unique-index')) {
      await db.exec(`DROP INDEX IF EXISTS public.bff_ceremony_links_one_live;
        CREATE UNIQUE INDEX bff_ceremony_links_one_live
        ON public.bff_ceremony_links (user_id, purpose)
        WHERE consumed_at IS NULL AND invalidated_at IS NULL;`);
    }
    out.issuance = await issuanceProbes(db);
    out.indexes = (
      await db.query(`SELECT indexname, indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'bff_ceremony_links'
      ORDER BY indexname LIMIT 20`)
    ).rows;
    out.rls = (
      await db.query(`SELECT relrowsecurity FROM pg_class
      WHERE oid = 'public.bff_ceremony_links'::regclass`)
    ).rows[0].relrowsecurity;
    const user = randomUUID();
    await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [
      user,
      'bounds@example.test',
    ]);
    const insert = async (purpose, seconds, attempts) => {
      const digest = createHash('sha256').update(randomUUID()).digest('hex');
      try {
        const result = await db.query(
          `INSERT INTO public.bff_ceremony_links
          (user_id, purpose, token_digest, origin, created_at, expires_at, claim_attempts, invalidated_at)
          VALUES ($1, $2, $3, 'https://example.test', '2026-11-28T00:00:00Z',
            '2026-11-28T00:00:00Z'::timestamptz + $4 * interval '1 second', $5, now())
          RETURNING claim_attempts, extract(epoch FROM expires_at - created_at)::int AS seconds`,
          [user, purpose, digest, seconds, attempts],
        );
        return { row: result.rows[0], code: null, constraint: null };
      } catch (error) {
        return { row: null, code: error.code, constraint: error.constraint };
      }
    };
    for (const [key, purpose, ceiling, attempts] of [
      ['recoveryLinkSeconds', 'RECOVERY', 1800, false],
      ['setupLinkSeconds', 'SETUP', 259200, false],
      ['ceremonyClaimAttempts', 'RECOVERY', 3, true],
    ]) {
      out.probes[key] = {
        ceiling,
        at: await insert(
          purpose,
          attempts ? 1 : ceiling,
          attempts ? ceiling : 0,
        ),
        above: await insert(
          purpose,
          attempts ? 1 : ceiling + 1,
          attempts ? ceiling + 1 : 0,
        ),
      };
    }
  } finally {
    await db.close();
  }
  process.stdout.write(JSON.stringify(out) + '\n');
  if (process.argv.includes('--assert-issuance')) {
    for (const [name, result] of Object.entries(out.issuance)) {
      console.log(
        `${result.pass ? 'PASS' : 'FAIL'} ${name}: ${JSON.stringify(result)}`,
      );
    }
    assert.ok(
      Object.values(out.issuance).every((result) => result.pass),
      'schema-backed issuance must succeed',
    );
  }
}
main().catch((error) => {
  process.stdout.write(JSON.stringify({ fatal: String(error.stack ?? error) }));
  process.exitCode = 1;
});
